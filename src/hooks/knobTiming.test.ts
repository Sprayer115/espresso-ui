import { describe, expect, it } from 'vitest';
import {
  HOLD_DEADZONE_MS,
  LONG_PRESS_MS,
  SHORT_PRESS_MAX_MS,
  getHoldTiming,
  getPressRelease,
} from './knobTiming';

describe('knob hold timing', () => {
  it('uses the shared 150/900/380 millisecond contract', () => {
    expect(HOLD_DEADZONE_MS).toBe(150);
    expect(LONG_PRESS_MS).toBe(900);
    expect(SHORT_PRESS_MAX_MS).toBe(380);
  });

  it.each([
    { elapsed: 0, phase: 'idle', visible: false, progress: 0 },
    { elapsed: 149, phase: 'deadzone', visible: false, progress: 0 },
    { elapsed: 150, phase: 'holding', visible: true, progress: 0 },
    { elapsed: 380, phase: 'holding', visible: true, progress: 230 / 750 },
    { elapsed: 381, phase: 'holding', visible: true, progress: 231 / 750 },
    { elapsed: 899, phase: 'holding', visible: true, progress: 749 / 750 },
    { elapsed: 900, phase: 'complete', visible: true, progress: 1 },
    { elapsed: 1200, phase: 'complete', visible: true, progress: 1 },
  ] as const)('classifies $elapsed ms without an early or delayed ring', ({ elapsed, phase, visible, progress }) => {
    const timing = getHoldTiming(elapsed);
    expect(timing.phase).toBe(phase);
    expect(timing.visible).toBe(visible);
    expect(timing.progress).toBeCloseTo(progress, 12);
  });

  it('clamps invalid and excessive elapsed values safely', () => {
    expect(getHoldTiming(-1)).toEqual({ phase: 'idle', visible: false, progress: 0 });
    expect(getHoldTiming(Number.POSITIVE_INFINITY).progress).toBe(1);
  });

  it.each([
    { elapsed: 149, release: 'short' },
    { elapsed: 150, release: 'short' },
    { elapsed: 380, release: 'short' },
    { elapsed: 381, release: 'none' },
    { elapsed: 899, release: 'none' },
    { elapsed: 900, release: 'long' },
    { elapsed: 901, release: 'long' },
  ] as const)('resolves release at $elapsed ms as $release', ({ elapsed, release }) => {
    expect(getPressRelease(elapsed)).toBe(release);
  });

  it('completes a long press on release even if RAF never fired, exactly once', () => {
    expect(getPressRelease(900, false)).toBe('long');
    expect(getPressRelease(900, true)).toBe('none');
    expect(getPressRelease(1200, true)).toBe('none');
  });

  it('never turns movement or cancellation into a click or delayed long press', () => {
    expect(getPressRelease(100, false, true)).toBe('none');
    expect(getPressRelease(900, false, true)).toBe('none');
  });
});
