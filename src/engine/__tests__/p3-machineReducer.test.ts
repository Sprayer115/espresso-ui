import { describe, expect, it } from 'vitest';
import { machineReducer as reduce } from '../machineReducer';
import { createInitialState } from '../scenarios';
import type { MachineAction, MachineState } from '../types';

const run = (state: MachineState, ...actions: Array<MachineAction | number>) => {
  let current = state;
  for (const action of actions) {
    const machineAction: MachineAction = typeof action === 'number'
      ? { type: 'TICK', dtMs: action }
      : action;
    current = reduce(current, machineAction);
  }
  return current;
};
const press: MachineAction = { type: 'PRESS_SHORT' };
const home: MachineAction = { type: 'PRESS_HOME' };
const right: MachineAction = { type: 'ROTATE', delta: 1 };
const left: MachineAction = { type: 'ROTATE', delta: -1 };

function focus(state: MachineState, index: number): MachineState {
  let next = state;
  while (next.focusIndex !== index) next = reduce(next, next.focusIndex < index ? right : left);
  return next;
}

describe('P3 onboarding and experience modes', () => {
  it('starts the tutorial after first power-on, supports SIMPLE/PRO, and does not repeat after power cycling', () => {
    let state = createInitialState('room-temperature');
    expect(state).toMatchObject({ poweredOn: false, experienceMode: 'simple', hasCompletedOnboarding: false });
    state = reduce(state, { type: 'TOGGLE_POWER' });
    expect(state).toMatchObject({ screen: 'onboarding', experienceMode: 'simple', hasCompletedOnboarding: false });
    const beforeTick = state.currentTempC;
    state = reduce(state, { type: 'TICK', dtMs: 100 });
    expect(state.currentTempC).toBeGreaterThan(beforeTick);
    state = reduce(state, right);
    expect(state.experienceMode).toBe('pro');
    state = reduce(state, right);
    expect(state.experienceMode).toBe('simple');
    state = reduce(state, home);
    expect(state.screen).toBe('onboarding');
    state = reduce(state, press);
    expect(state).toMatchObject({ screen: 'home', experienceMode: 'simple', hasCompletedOnboarding: true });
    state = reduce(state, { type: 'TOGGLE_POWER' });
    state = reduce(state, { type: 'TOGGLE_POWER' });
    expect(state.screen).toBe('home');
  });

  it('loads harness scenarios as completed PRO fixtures', () => {
    for (const scenario of ['ready-usual', 'cold-heating', 'overheat-101', 'post-steam-cooldown', 'dial-in-sour', 'descale-due', 'low-water', 'sensor-error'] as const) {
      expect(createInitialState(scenario)).toMatchObject({ experienceMode: 'pro', hasCompletedOnboarding: true });
    }
  });

  it('uses distinct SIMPLE and PRO focus maps without losing hidden Pro values', () => {
    let state = reduce(createInitialState(), press);
    expect(state).toMatchObject({ screen: 'brew-setup', focusIndex: 5 });
    state = focus(state, 2);
    state = run(state, press, right, press);
    expect(state.recipes.espresso.yieldG).toBe(36.5);
    state = reduce(state, home);
    state = focus(state, 4);
    state = reduce(state, press);
    expect(state.focusIndex).toBe(1);
    state = reduce(state, press);
    expect(state.experienceMode).toBe('simple');
    state = reduce(state, home);
    state = focus(state, 0);
    state = reduce(state, press);
    expect(state).toMatchObject({ screen: 'brew-setup', focusIndex: 3 });
    state = focus(state, 1);
    state = run(state, press, right, press);
    expect(state.recipes.espresso.yieldG).toBe(37);
    expect(state.recipes.espresso.pressureBar).toBe(9);
    expect(state.recipes.espresso.preInfS).toBe(3);
    state = focus(state, 2);
    state = run(state, press, right, press);
    expect(state.boilerPhase).toBe('heating-brew');
  });
});

describe('P3 thermodynamics', () => {
  it('does not freeze cold heating through per-tick rounding', () => {
    const initial = createInitialState('cold-heating');
    const oneTick = reduce(initial, { type: 'TICK', dtMs: 100 });
    expect(oneTick.currentTempC).toBeGreaterThan(64);
    expect(oneTick.tempEtaS).toBeCloseTo(129.9);
    const large = reduce(initial, { type: 'TICK', dtMs: 60_000 });
    let small = initial;
    for (let index = 0; index < 600; index += 1) small = reduce(small, { type: 'TICK', dtMs: 100 });
    expect(small.currentTempC).toBeCloseTo(large.currentTempC, 10);
    expect(small.currentTempC).toBeCloseTo(77.3846153846, 6);
    expect(small.tempEtaS).toBeCloseTo(70, 8);
    small = reduce(small, { type: 'TICK', dtMs: 70_000 });
    expect(small).toMatchObject({ boilerPhase: 'ready-brew', currentTempC: 93, tempEtaS: 0 });
  });

  it('leaves steam without a phantom temperature or cooldown', () => {
    let state = run(createInitialState(), right, right, press);
    expect(state.currentTempC).toBe(93);
    const immediate = reduce(state, home);
    expect(immediate).toMatchObject({ screen: 'home', boilerPhase: 'ready-brew', currentTempC: 93, tempEtaS: 0 });
    state = reduce(state, { type: 'TICK', dtMs: 1000 });
    const early = reduce(state, home);
    expect(early.currentTempC).toBeCloseTo(94.175, 3);
    expect(early.tempEtaS).toBe(3);
    expect(early.tempEtaTotalS).toBe(3);
    const full = reduce(run(state, 40_000), home);
    expect(full).toMatchObject({ boilerPhase: 'cooling-brew', currentTempC: 140, tempEtaS: 94, tempEtaTotalS: 94 });
  });

  it('runs active cooldown flush at 4× thermal rate but real water rate', () => {
    let state = run(createInitialState('post-steam-cooldown'), right, right, right, press, press);
    expect(state).toMatchObject({ screen: 'flush', boilerPhase: 'cooling-brew', flush: { active: true } });
    state = reduce(state, { type: 'TICK', dtMs: 1000 });
    expect(state.tempEtaS).toBe(46);
    expect(state.currentTempC).toBeCloseTo(116);
    expect(state.flush).toMatchObject({ active: true, elapsedS: 1, volumeMl: 8 });
    state = reduce(state, press);
    expect(state.flush.active).toBe(false);
    state = reduce(state, { type: 'TICK', dtMs: 1000 });
    expect(state.tempEtaS).toBe(45);
    expect(state.currentTempC).toBeCloseTo(115.5);
    state = reduce(state, press);
    state = reduce(state, { type: 'TICK', dtMs: 11_250 });
    expect(state).toMatchObject({ boilerPhase: 'ready-brew', currentTempC: 93, tempEtaS: 0 });
    expect(state.flush.active).toBe(false);
    expect(state.flush.volumeMl).toBe(90);
  });

  it('bills only the partial final tick when cooldown flush reaches ready', () => {
    let state = run(createInitialState('post-steam-cooldown'), right, right, right, press, press);
    state = { ...state, tempEtaS: 0.5 };
    state = reduce(state, { type: 'TICK', dtMs: 250 });
    expect(state).toMatchObject({ boilerPhase: 'ready-brew', currentTempC: 93 });
    expect(state.flush).toMatchObject({ active: false, elapsedS: 0.125, volumeMl: 1 });
    state = reduce(state, { type: 'TICK', dtMs: 1000 });
    expect(state.flush.volumeMl).toBe(1);
  });

  it('keeps FLUSH locked while heating and does not accelerate in the background', () => {
    let state = run(createInitialState('cold-heating'), right, right, right, press, press);
    expect(state.screen).toBe('flush');
    expect(state.flush.active).toBe(false);
    expect(state.tempEtaS).toBe(130);
    state = run(createInitialState('post-steam-cooldown'), right, right, right, press, press, home, 1000);
    expect(state.flush.active).toBe(false);
    expect(state.tempEtaS).toBe(49);
  });
});

  it('keeps the sensor fault latched across a power cycle without advancing heat', () => {
    let state = createInitialState('sensor-error');
    state = reduce(state, { type: 'TOGGLE_POWER' });
    state = reduce(state, { type: 'TOGGLE_POWER' });
    expect(state).toMatchObject({ screen: 'sensor-error', sensorErrorCode: 'E03' });
    const temp = state.currentTempC;
    state = reduce(state, { type: 'TICK', dtMs: 10_000 });
    expect(state).toMatchObject({ screen: 'sensor-error', currentTempC: temp });
    expect(reduce(state, press).screen).toBe('sensor-error');
  });

  it('retains legacy standby only through context-sensitive Escape, not global HOME', () => {
    let state = createInitialState();
    state = reduce(state, { type: 'PRESS_LONG' });
    expect(state.screen).toBe('standby');
    expect(reduce(state, press).screen).toBe('home');
    expect(reduce(createInitialState(), home).screen).toBe('home');
  });

describe('P3 global home and process cleanup', () => {
  it('discards an in-progress edit and returns home', () => {
    let state = run(createInitialState(), press, left, left, left, left, press, right, right);
    expect(state.recipes.espresso.pressureBar).toBe(9.2);
    state = reduce(state, home);
    expect(state).toMatchObject({ screen: 'home', editingField: null });
    expect(state.recipes.espresso.pressureBar).toBe(9);
  });

  it('discards a live brew without producing a result', () => {
    let state = run(createInitialState(), press, press, 5000);
    expect(state.screen).toBe('brew-live');
    const previous = state.lastShot;
    state = reduce(state, home);
    expect(state).toMatchObject({ screen: 'home', activeBrew: null, lastShot: previous });
  });

  it('clears activeBrew on every exit from the result', () => {
    for (const action of [home, press, right] as const) {
      let state = run(createInitialState(), press, press, 28_000, 1200);
      expect(state).toMatchObject({ screen: 'brew-result' });
      expect(state.activeBrew).not.toBeNull();
      state = reduce(state, action);
      if (action === right) state = reduce(state, press);
      expect(state.activeBrew).toBeNull();
    }
  });

  it('aborts descale without refilling or clearing the warning', () => {
    let state = focus(createInitialState('descale-due'), 5);
    state = run(state, press, right, press, press, press, 1000);
    expect(state.descale.remainingS).toBeLessThan(760);
    state = reduce(state, home);
    expect(state).toMatchObject({ screen: 'home', descaleDue: true, waterPct: 75 });
    expect(state.descale.active).toBe(false);
  });

  it('returns from refill without inventing water and leaves sensor error latched', () => {
    const refill = reduce(createInitialState('low-water'), home);
    expect(refill).toMatchObject({ screen: 'home', waterPct: 0 });
    const sensor = reduce(createInitialState('sensor-error'), home);
    expect(sensor.screen).toBe('sensor-error');
  });

  it('completes descale with the completion state already refilled and DUE cleared', () => {
    let state = focus(createInitialState('descale-due'), 5);
    state = run(state, press, right, press, press, press, 19_000, press);
    expect(state).toMatchObject({ screen: 'descale-step', waterPct: 100, descaleDue: false });
    expect(state.descale.step).toBe(5);
  });
});
