export const LONG_PRESS_MS = 900;
export const HOLD_DEADZONE_MS = 150;
export const SHORT_PRESS_MAX_MS = 380;

export type HoldPhase = 'idle' | 'deadzone' | 'holding' | 'complete';
export type PressRelease = 'short' | 'long' | 'none';

export interface HoldTiming {
  phase: HoldPhase;
  visible: boolean;
  progress: number;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Pure hold geometry shared by the knob and OLED. There is no second timer. */
export function getHoldTiming(elapsedMs: number): HoldTiming {
  const elapsed = Number.isNaN(elapsedMs) ? 0 : Math.max(0, elapsedMs);
  if (elapsed < HOLD_DEADZONE_MS) {
    return {
      phase: elapsed === 0 ? 'idle' : 'deadzone',
      visible: false,
      progress: 0,
    };
  }

  const progress = clamp01((elapsed - HOLD_DEADZONE_MS) / (LONG_PRESS_MS - HOLD_DEADZONE_MS));
  return {
    phase: progress >= 1 ? 'complete' : 'holding',
    visible: true,
    progress,
  };
}

/**
 * Resolves a release using the actual timestamp, even when RAF was throttled.
 * Movement/cancellation always wins; a completed long press is idempotent.
 */
export function getPressRelease(
  elapsedMs: number,
  longPressFired = false,
  cancelled = false,
): PressRelease {
  if (cancelled || longPressFired) return 'none';
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  if (elapsed >= LONG_PRESS_MS) return 'long';
  if (elapsed <= SHORT_PRESS_MAX_MS) return 'short';
  return 'none';
}

/** Fraction of the long-press threshold after which release is deliberately inert. */
export function isShortPress(elapsedMs: number): boolean {
  return getPressRelease(elapsedMs) === 'short';
}
