import { describe, expect, it } from 'vitest';
import { machineReducer as reduce } from '../machineReducer';
import { BEAN_PRESETS, createInitialState } from '../scenarios';
import type { MachineAction, MachineState, ScenarioId } from '../types';

const SCENARIOS: ScenarioId[] = [
  'room-temperature',
  'ready-usual',
  'cold-heating',
  'overheat-101',
  'post-steam-cooldown',
  'dial-in-sour',
  'descale-due',
  'low-water',
  'sensor-error',
];

const run = (
  state: MachineState,
  ...actions: Array<MachineAction | number>
): MachineState =>
  actions.reduce(
    (current, action) =>
      reduce(current, typeof action === 'number' ? { type: 'TICK', dtMs: action } : action),
    state,
  );

const press: MachineAction = { type: 'PRESS_SHORT' };
const hold: MachineAction = { type: 'PRESS_LONG' };
const right: MachineAction = { type: 'ROTATE', delta: 1 };
const left: MachineAction = { type: 'ROTATE', delta: -1 };

function focus(state: MachineState, index: number): MachineState {
  let next = state;
  const direction = next.focusIndex <= index ? 1 : -1;
  while (next.focusIndex !== index) {
    next = reduce(next, { type: 'ROTATE', delta: direction });
  }
  return next;
}

function settings(state = createInitialState()): MachineState {
  return run(state, right, right, right, right, press);
}

function flush(state = createInitialState()): MachineState {
  return run(state, right, right, right, press);
}

function steam(state = createInitialState()): MachineState {
  return run(state, right, right, press);
}

describe('scenario fixtures', () => {
  it.each(SCENARIOS)('creates a fresh, internally consistent %s state', (scenario) => {
    const first = createInitialState(scenario);
    const second = createInitialState(scenario);

    expect(first.activeScenario).toBe(scenario);
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(first.recipes).not.toBe(second.recipes);
    expect(first.beanPresets).not.toBe(second.beanPresets);
    expect(first.beanPresets.map((bean) => bean.name)).toEqual([
      'House Espresso',
      'Ethiopia Light',
      'Colombia Washed',
    ]);
  });

  it('configures thermal, water, sensor, maintenance, and dial-in variants', () => {
    expect(createInitialState('room-temperature')).toMatchObject({
      boilerPhase: 'heating-brew',
      currentTempC: 22,
      targetTempC: 93,
      tempEtaS: 150,
      tempEtaTotalS: 150,
    });
    expect(createInitialState('ready-usual')).toMatchObject({
      boilerPhase: 'ready-brew',
      currentTempC: 93,
      tempEtaS: 0,
    });
    expect(createInitialState('cold-heating')).toMatchObject({
      boilerPhase: 'heating-brew',
      currentTempC: 64,
      tempEtaS: 130,
    });
    expect(createInitialState('overheat-101')).toMatchObject({
      boilerPhase: 'cooling-brew',
      currentTempC: 101,
    });
    expect(createInitialState('post-steam-cooldown').boilerPhase).toBe('cooling-brew');
    expect(createInitialState('dial-in-sour')).toMatchObject({
      dialInEnabled: true,
      lastShot: { timeS: 19, yieldG: 42 },
      prevShot: { timeS: 25, yieldG: 38 },
    });
    expect(createInitialState('descale-due').descaleDue).toBe(true);
    expect(createInitialState('low-water')).toMatchObject({ screen: 'refill-water', waterPct: 0 });
    expect(createInitialState('sensor-error')).toMatchObject({
      screen: 'sensor-error',
      sensorErrorCode: 'E03',
    });
  });

  it('loads scenarios and resets telemetry without sharing mutable recipe state', () => {
    const loaded = reduce(createInitialState('cold-heating'), {
      type: 'LOAD_SCENARIO',
      scenario: 'descale-due',
    });
    expect(loaded).toEqual(createInitialState('descale-due'));

    const counted = run(loaded, right, press, hold);
    const reset = reduce(counted, { type: 'RESET_COUNTERS' });
    expect(reset).toMatchObject({ actionCount: 0, turnCount: 0, clickCount: 0 });
    expect(reset.screen).toBe(counted.screen);
  });
});

describe('KT1 — wake, setup, brew, result', () => {
  it('wakes from legacy standby with either a turn or a press', () => {
    const standby = { ...createInitialState(), screen: 'standby' as const };
    expect(standby.screen).toBe('standby');
    expect(reduce(standby, right).screen).toBe('home');
    expect(reduce(standby, press).screen).toBe('home');
    expect(reduce(standby, { type: 'TICK', dtMs: 1000 }).screen).toBe('standby');
  });

  it('defaults setup focus to START for the two-action R1.2 happy path', () => {
    let state = createInitialState();
    state = reduce(state, press);
    expect(state).toMatchObject({ screen: 'brew-setup', selectedDrink: 'espresso', focusIndex: 5 });
    state = reduce(state, press);
    expect(state.screen).toBe('brew-live');
    expect(state.activeBrew?.elapsedS).toBe(0);
  });

  it('keeps the five home tile indices and clamps focus at both ends', () => {
    let state = createInitialState();
    state = reduce(state, left);
    expect(state.focusIndex).toBe(0);
    state = focus(state, 4);
    expect(reduce(state, right).focusIndex).toBe(4);
    expect(reduce(createInitialState('descale-due'), { type: 'ROTATE', delta: -1 }).focusIndex).toBe(0);
    expect(run(focus(createInitialState('descale-due'), 5), right).focusIndex).toBe(5);
  });

  it('toggles mains power via rocker switch and keeps STANDBY out of Settings', () => {
    // 1. Hardware rocker switch turns machine completely off and ignores knob input
    let state = createInitialState();
    state = reduce(state, { type: 'TOGGLE_POWER' });
    expect(state.poweredOn).toBe(false);
    expect(run(state, right, press, hold).poweredOn).toBe(false);

    // 2. While powered off, boiler cools gradually toward 22 °C
    state = reduce(state, { type: 'TICK', dtMs: 10_000 });
    expect(state.currentTempC).toBe(89);

    // 3. Switching back ON heats from residual temperature toward 93 °C
    state = reduce(state, { type: 'TOGGLE_POWER' });
    expect(state).toMatchObject({
      poweredOn: true,
      screen: 'home',
      boilerPhase: 'heating-brew',
      currentTempC: 89,
      targetTempC: 93,
    });
    expect(state.tempEtaS).toBeGreaterThan(0);

    // 4. The final Settings item is SOUND, never STANDBY.
    const viaSettings = run(focus(settings(), 5), press);
    expect(viaSettings).toMatchObject({ poweredOn: true, screen: 'settings', soundEnabled: false });
    expect(viaSettings.screen).not.toBe('standby');
  });

  it('selects DOUBLE and exposes its recipe', () => {
    const state = run(createInitialState(), right, press);
    expect(state).toMatchObject({
      selectedDrink: 'double',
      screen: 'brew-setup',
      focusIndex: 5,
    });
    expect(state.recipes.double.yieldG).toBe(54);
  });

  it('edits, clamps, and rounds each brew parameter with finer granularity (I11)', () => {
    const cases = [
      { index: 1, field: 'pressureBar', initial: 9, edited: 9.1 },
      { index: 2, field: 'yieldG', initial: 36, edited: 36.5 },
      { index: 3, field: 'tempC', initial: 93, edited: 93.5 },
      { index: 4, field: 'preInfS', initial: 3, edited: 4 },
    ] as const;

    for (const testCase of cases) {
      let state = run(createInitialState(), press);
      state = focus(state, testCase.index);
      state = run(state, press, right);
      expect(state.editingField).toBe(testCase.field);
      expect(state.recipes.espresso[testCase.field]).toBe(testCase.edited);
      state = reduce(state, press);
      expect(state.editingField).toBeNull();
      expect(state.recipes.espresso[testCase.field]).toBe(testCase.edited);
    }
  });

  it('syncs boiler target temperature and locks START after editing tempC (I13)', () => {
    let state = run(createInitialState(), press);
    state = focus(state, 3);
    state = run(state, press, left, left, press); // 93.0 -> 92.0 °C
    expect(state).toMatchObject({
      boilerPhase: 'cooling-brew',
      targetTempC: 92,
    });
    expect(state.tempEtaS).toBeGreaterThan(0);

    // START stays locked while cooling
    state = focus(state, 5);
    expect(reduce(state, press).screen).toBe('brew-setup');

    // Once cooled to 92 °C, boiler becomes ready and START works
    state = reduce(state, { type: 'TICK', dtMs: state.tempEtaS * 1000 });
    expect(state).toMatchObject({ boilerPhase: 'ready-brew', currentTempC: 92, tempEtaS: 0 });
    expect(reduce(state, press).screen).toBe('brew-live');
  });

  it('R6.3: long press reverts an in-progress edit and preserves a committed value', () => {
    let state = run(createInitialState(), press, left, left, left, left, press, right, right);
    expect(state.recipes.espresso.pressureBar).toBe(9.2);
    state = reduce(state, hold);
    expect(state.recipes.espresso.pressureBar).toBe(9);
    expect(state.editingField).toBeNull();

    state = run(state, press, right, press, press, right, hold);
    expect(state.recipes.espresso.pressureBar).toBe(9.1);
  });

  it('applies the documented field limits', () => {
    let state = { ...run(createInitialState(), press), focusIndex: 1 };
    state = { ...state, recipes: { ...state.recipes, espresso: { ...state.recipes.espresso, pressureBar: 12 } } };
    state = run(state, press, right);
    expect(state.recipes.espresso.pressureBar).toBe(12);

    state = run(state, ...Array.from({ length: 65 }, () => left));
    expect(state.recipes.espresso.pressureBar).toBe(6);
  });

  it('starts powered off at room temperature and heats to ready once switched on', () => {
    let state = createInitialState('room-temperature');
    expect(state).toMatchObject({
      poweredOn: false,
      screen: 'home',
      boilerPhase: 'heating-brew',
      currentTempC: 22,
      targetTempC: 93,
    });

    // Flipping rocker switch ON starts heating from 22 °C
    state = reduce(state, { type: 'TOGGLE_POWER' });
    expect(state).toMatchObject({
      poweredOn: true,
      boilerPhase: 'heating-brew',
      currentTempC: 22,
      targetTempC: 93,
    });
    const halfEtaMs = Math.floor(state.tempEtaS * 500);
    const restEtaMs = state.tempEtaS * 1000 - halfEtaMs;

    state = reduce(state, { type: 'TICK', dtMs: halfEtaMs });
    expect(state.boilerPhase).toBe('heating-brew');
    expect(state.currentTempC).toBeGreaterThan(22);
    expect(state.currentTempC).toBeLessThan(93);

    state = reduce(state, { type: 'TICK', dtMs: restEtaMs });
    expect(state).toMatchObject({
      boilerPhase: 'ready-brew',
      currentTempC: 93,
      tempEtaS: 0,
    });
    state = run(state, press, press); // complete the tutorial in SIMPLE, then open setup
    expect(state).toMatchObject({ screen: 'brew-setup', hasCompletedOnboarding: true });
    expect(reduce(state, press).screen).toBe('brew-live');
  });

  it('locks START while heating or cooling until TICK reaches brew temperature', () => {
    for (const scenario of ['cold-heating', 'overheat-101', 'post-steam-cooldown'] as const) {
      let state = run(createInitialState(scenario), press, press);
      expect(state.screen).toBe('brew-setup');
      state = reduce(state, { type: 'TICK', dtMs: 60_000 });
      if (scenario === 'cold-heating') {
        expect(state.boilerPhase).toBe('heating-brew');
        expect(state.currentTempC).toBeGreaterThan(64);
        state = reduce(state, { type: 'TICK', dtMs: 70_000 });
      }
      expect(state.boilerPhase).toBe('ready-brew');
      expect(state.currentTempC).toBe(93);
      expect(state.tempEtaS).toBe(0);
      expect(reduce(state, press).screen).toBe('brew-live');
    }
  });

  it('advances elapsed time/yield, holds done for 1.2 seconds, then records the result', () => {
    let state = run(createInitialState(), press, press, 1000);
    expect(state.activeBrew?.elapsedS).toBe(1);
    expect(state.activeBrew?.yieldG).toBe(0);

    state = reduce(state, { type: 'TICK', dtMs: 27_000 });
    expect(state).toMatchObject({ screen: 'brew-done', activeBrew: { elapsedS: 28, yieldG: 36 } });
    state = reduce(state, { type: 'TICK', dtMs: 1199 });
    expect(state.screen).toBe('brew-done');
    state = reduce(state, { type: 'TICK', dtMs: 1 });
    expect(state).toMatchObject({ screen: 'brew-result', focusIndex: 0 });
    expect(state.lastShot).toMatchObject({ timeS: 28, yieldG: 36, beanName: 'House Espresso' });
  });

  it('can stop a shot early, return via ADJUST, or finish via DONE', () => {
    let state = run(createInitialState(), press, press, 8000, press);
    expect(state.screen).toBe('brew-done');
    expect(state.lastShot?.timeS).toBe(8);
    state = run(state, 1200, right, press);
    expect(state.screen).toBe('brew-setup');

    state = run(state, right, right, right, right, press, 28_000, 1200, left, press);
    expect(state.screen).toBe('home');
    expect(state.prevShot?.timeS).toBe(8);
    expect(state.lastShot?.timeS).toBe(28);
  });

  it('limits brew-result focus to DONE and ADJUST after removing grind (I9)', () => {
    let state = run(createInitialState(), press, press, 28_000, 1200, right, right);
    expect(state.focusIndex).toBe(1);

    const dialIn = { ...createInitialState('dial-in-sour'), screen: 'brew-result' as const };
    state = run(dialIn, right, right);
    expect(state.focusIndex).toBe(1);
  });

  it('counts each input action, turns, and short clicks independently', () => {
    const state = run(createInitialState(), press, press, 1000, hold, right, hold);
    expect(state).toMatchObject({ actionCount: 5, turnCount: 1, clickCount: 2 });
  });
});

describe('KT2 — steam readiness, one-press control, cooldown', () => {
  it('heats to steam, toggles steaming with one press, and keeps runtime', () => {
    let state = steam();
    expect(state).toMatchObject({ screen: 'steam', boilerPhase: 'heating-steam', focusIndex: 1 });
    expect(reduce(state, press).boilerPhase).toBe('heating-steam');

    state = reduce(state, { type: 'TICK', dtMs: 40_000 });
    expect(state).toMatchObject({ boilerPhase: 'ready-steam', currentTempC: 140 });
    state = reduce(state, press);
    expect(state).toMatchObject({ boilerPhase: 'steaming', steam: { active: true } });
    state = reduce(state, { type: 'TICK', dtMs: 12_000 });
    expect(state.steam.elapsedS).toBe(12);
    state = reduce(state, press);
    expect(state).toMatchObject({ boilerPhase: 'ready-steam', steam: { active: false, elapsedS: 12 } });
    state = reduce(state, { type: 'TICK', dtMs: 3000 });
    expect(state.steam.elapsedS).toBe(12);
  });

  it('R2.2/R2.3: returning home cools to brew and re-enables START', () => {
    let state = run(steam(), 40_000, press, 5000, left, press);
    expect(state).toMatchObject({
      screen: 'home',
      boilerPhase: 'cooling-brew',
      currentTempC: 140,
      tempEtaS: 94,
      steam: { active: false },
    });

    state = run(state, left, left, press, press);
    expect(state.screen).toBe('brew-setup');
    state = reduce(state, { type: 'TICK', dtMs: 94_000 });
    expect(state.boilerPhase).toBe('ready-brew');
    expect(reduce(state, press).screen).toBe('brew-live');
  });

  it('supports FLUSH / hot water start, stop, volume tracking, and return to home (I2)', () => {
    let state = flush();
    expect(state).toMatchObject({ screen: 'flush', focusIndex: 1, flush: { active: false, elapsedS: 0, volumeMl: 0 } });
    state = reduce(state, press);
    expect(state.flush.active).toBe(true);
    state = reduce(state, { type: 'TICK', dtMs: 5000 });
    expect(state.flush).toMatchObject({ active: true, elapsedS: 5, volumeMl: 40 });
    state = reduce(state, press);
    expect(state.flush.active).toBe(false);
    state = run(state, left, press);
    expect(state).toMatchObject({ screen: 'home', focusIndex: 3 });
  });

  it('BACKFLUSH opens the horizontal Under Development screen and returns to settings', () => {
    let state = run(settings(), right, right, press);
    expect(state).toMatchObject({ screen: 'under-dev', underDevFeature: 'BACKFLUSH' });
    state = reduce(state, press);
    expect(state).toMatchObject({ screen: 'settings', focusIndex: 3, underDevFeature: 'BACKFLUSH' });
  });
});

describe('KT3 — bean log and reversible dial-in', () => {
  it('toggles dial-in and cycles all three coffee bean profiles with their recipes (R3.6)', () => {
    let state = run(settings(), right, right, right, press);
    expect(state.screen).toBe('dial-in-log');
    state = run(state, right, press);
    expect(state.dialInEnabled).toBe(true);

    state = run(state, right, press);
    expect(state.activeBeanId).toBe('ethiopia-light');
    expect(state.recipes.espresso).toEqual(BEAN_PRESETS[1].recipe);
    state = run(state, press, press);
    expect(state.activeBeanId).toBe('house-espresso');
    expect(state.recipes.espresso).toEqual(BEAN_PRESETS[0].recipe);
  });

  it('restores pre-adjustment recipes and returns to settings', () => {
    let state = run(settings(), right, right, right, press);
    const original = state.recipes;
    state = run(state, right, right, press, press);
    expect(state.activeBeanId).toBe('colombia-washed');
    expect(state.recipes).not.toEqual(original);
    expect(state.previousRecipes).toEqual(original);
    state = run(state, right, press);
    expect(state.recipes).toEqual(original);
    expect(state.previousRecipes).toBeNull();
    state = run(state, left, left, left, press);
    expect(state).toMatchObject({ screen: 'settings', focusIndex: 4 });
  });
});

describe('KT4 — maintenance and recovery', () => {
  it('opens the due alert from home and LATER preserves the non-blocking warning', () => {
    let state = focus(createInitialState('descale-due'), 5);
    state = reduce(state, press);
    expect(state).toMatchObject({ screen: 'descale-due', focusIndex: 0 });
    state = reduce(state, press);
    expect(state).toMatchObject({
      screen: 'home',
      focusIndex: 5,
      descaleDue: true,
      descalePromptShown: true,
    });
  });

  it('START enters the wizard and LATER still allows a normal brew', () => {
    let state = focus(createInitialState('descale-due'), 5);
    state = run(state, press, right, press);
    expect(state).toMatchObject({ screen: 'descale-step', descale: { active: true, step: 1 } });

    state = run(focus(createInitialState('descale-due'), 5), press, press, left, left, left, left, left, press, press);
    expect(state.screen).toBe('brew-live');
  });

  it('walks steps 1→2→3 and accelerates the 760-second countdown at 40×', () => {
    let state = focus(createInitialState('descale-due'), 5);
    state = run(state, press, right, press, press, press);
    expect(state.descale).toMatchObject({ step: 3, remainingS: 760, active: true });
    state = reduce(state, { type: 'TICK', dtMs: 1000 });
    expect(state.descale.remainingS).toBe(720);
    state = reduce(state, { type: 'TICK', dtMs: 17_999 });
    expect(state.descale.step).toBe(3);
    expect(state.descale.remainingS).toBeCloseTo(0.04);
    state = reduce(state, { type: 'TICK', dtMs: 1 });
    expect(state.descale).toMatchObject({ step: 4, remainingS: 0 });
  });

  it('pauses on cancel, CONTINUE resumes the exact step, and CANCEL exits unfinished (R5.5)', () => {
    let state = focus(createInitialState('descale-due'), 5);
    state = run(state, press, right, press, press, press, 1000, right, press);
    expect(state).toMatchObject({
      screen: 'descale-cancel',
      descale: { paused: true, pausedStep: 3, remainingS: 720 },
    });
    state = reduce(state, { type: 'TICK', dtMs: 1000 });
    expect(state.descale.remainingS).toBe(720);
    state = reduce(state, press);
    expect(state).toMatchObject({
      screen: 'descale-step',
      descale: { step: 3, remainingS: 720, paused: false, pausedStep: null },
    });
    state = reduce(state, { type: 'TICK', dtMs: 1000 });
    expect(state.descale.remainingS).toBe(680);

    state = run(state, hold, right, press);
    expect(state).toMatchObject({
      screen: 'home',
      descaleDue: true,
      descale: { active: false, step: 1, remainingS: 760 },
    });
  });

  it('can cancel during manual steps and CONTINUE returns to that step', () => {
    let state = focus(createInitialState('descale-due'), 5);
    state = run(state, press, right, press, press, right, press, press);
    expect(state).toMatchObject({ screen: 'descale-step', descale: { step: 2, paused: false } });
  });

  it('finishes rinse and step 5, clears DUE, and refills the tank', () => {
    let state = focus(createInitialState('descale-due'), 5);
    state = run(state, press, right, press, press, press, 19_000, press);
    expect(state.descale.step).toBe(5);
    state = reduce(state, press);
    expect(state).toMatchObject({
      screen: 'home',
      waterPct: 100,
      descaleDue: false,
      descalePromptShown: false,
      descale: { active: false },
    });
  });

  it('allows preventive descaling from settings when not due', () => {
    let state = run(settings(), right, press);
    expect(state).toMatchObject({ screen: 'descale-step', descale: { active: true } });
    state = run(state, right, press, right, press);
    expect(state).toMatchObject({ screen: 'home', descaleDue: false, descale: { active: false } });
  });

  it('REFILL_WATER and the refill confirmation both restore a usable home', () => {
    const lowWater = createInitialState('low-water');
    expect(reduce(lowWater, right).waterPct).toBe(0);
    expect(reduce(lowWater, press)).toMatchObject({ screen: 'home', waterPct: 100 });
    expect(reduce(lowWater, { type: 'REFILL_WATER' })).toMatchObject({
      screen: 'home',
      waterPct: 100,
    });
  });

  it('keeps the sensor-error screen latched and non-brewable', () => {
    const initial = createInitialState('sensor-error');
    const state = run(initial, right, press, hold, 1000, { type: 'REFILL_WATER' });
    expect(state.screen).toBe('sensor-error');
    expect(state.sensorErrorCode).toBe('E03');
    expect(state.activeBrew).toBeNull();
    expect(reduce(state, { type: 'LOAD_SCENARIO', scenario: 'ready-usual' }).sensorErrorCode).toBeNull();
  });
});
