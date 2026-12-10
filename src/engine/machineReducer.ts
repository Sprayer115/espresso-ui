import { BREW_FIELDS, brewStartFocus, type BrewField } from './brewConfig';
import { createInitialState } from './scenarios';
import type {
  BrewRecipe,
  DescaleStep,
  DrinkKind,
  MachineAction,
  MachineState,
  ScreenId,
} from './types';

type EditableField = BrewField;

const LIMITS: Record<EditableField, { min: number; max: number; step: number }> = {
  pressureBar: { min: 6, max: 12, step: 0.1 },
  yieldG: { min: 15, max: 60, step: 0.5 },
  tempC: { min: 85, max: 98, step: 0.5 },
  preInfS: { min: 0, max: 15, step: 1 },
};

const BREW_DONE_MS = 1200;
const DESCALE_SECONDS_PER_SECOND = 40;
const BREW_RAMP_SECONDS = 3;
const FLUSH_ML_PER_SECOND = 8;
const AMBIENT_TEMP_C = 22;
const POWER_OFF_COOL_RATE_C_PER_S = 0.4;
const COOLDOWN_FLUSH_RATE = 4;
const STEAM_EXIT_SECONDS_PER_C = 2;
const TEMP_EPSILON = 0.05;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const rounded = (value: number): number => Math.round(value * 10) / 10;

const copyRecipes = (
  recipes: Record<DrinkKind, BrewRecipe>,
): Record<DrinkKind, BrewRecipe> => ({
  espresso: { ...recipes.espresso },
  double: { ...recipes.double },
});

function navigate(state: MachineState, screen: ScreenId, focusIndex = 0): MachineState {
  return {
    ...state,
    screen,
    previousScreen: state.screen,
    focusIndex,
    editingField: null,
    editBackupValue: null,
  };
}

function moveFocus(state: MachineState, delta: 1 | -1, maximum: number): MachineState {
  if (state.editingField) return state;
  return { ...state, focusIndex: clamp(state.focusIndex + delta, 0, maximum) };
}

function snapshotRecipes(state: MachineState): MachineState {
  return state.previousRecipes
    ? state
    : { ...state, previousRecipes: copyRecipes(state.recipes) };
}

function fieldValue(state: MachineState, field: EditableField): number {
  return state.recipes[state.selectedDrink][field];
}

function beginEdit(state: MachineState, field: EditableField): MachineState {
  const withSnapshot = snapshotRecipes(state);
  return {
    ...withSnapshot,
    editingField: field,
    editBackupValue: fieldValue(state, field),
  };
}

function editValue(state: MachineState, delta: 1 | -1): MachineState {
  const field = state.editingField;
  if (!field) return state;

  const limits = LIMITS[field];
  const value = rounded(
    clamp(fieldValue(state, field) + delta * limits.step, limits.min, limits.max),
  );

  return {
    ...state,
    recipes: {
      ...state.recipes,
      [state.selectedDrink]: {
        ...state.recipes[state.selectedDrink],
        [field]: value,
      },
    },
  };
}

function syncBoilerToTemp(state: MachineState, desiredTempC: number): MachineState {
  if (
    state.boilerPhase !== 'ready-brew' &&
    state.boilerPhase !== 'heating-brew' &&
    state.boilerPhase !== 'cooling-brew'
  ) {
    return state;
  }

  const diff = desiredTempC - state.currentTempC;
  if (Math.abs(diff) < TEMP_EPSILON) {
    return {
      ...state,
      boilerPhase: 'ready-brew',
      currentTempC: desiredTempC,
      targetTempC: desiredTempC,
      tempEtaS: 0,
      tempEtaTotalS: 0,
    };
  }

  const eta = Math.max(6, Math.round(Math.abs(diff) * 8));
  return {
    ...state,
    boilerPhase: diff > 0 ? 'heating-brew' : 'cooling-brew',
    targetTempC: desiredTempC,
    tempEtaS: eta,
    tempEtaTotalS: eta,
  };
}

function commitEdit(state: MachineState): MachineState {
  const field = state.editingField;
  const cleared: MachineState = { ...state, editingField: null, editBackupValue: null };
  if (field === 'tempC') {
    return syncBoilerToTemp(cleared, cleared.recipes[cleared.selectedDrink].tempC);
  }
  return cleared;
}

function revertEdit(state: MachineState): MachineState {
  const field = state.editingField;
  const backup = state.editBackupValue;
  if (!field || backup === null) return state;

  return {
    ...state,
    recipes: {
      ...state.recipes,
      [state.selectedDrink]: {
        ...state.recipes[state.selectedDrink],
        [field]: backup,
      },
    },
    editingField: null,
    editBackupValue: null,
  };
}

function startDescale(state: MachineState): MachineState {
  const next = navigate(state, 'descale-step');
  return {
    ...next,
    descale: {
      active: true,
      step: 1,
      remainingS: 760,
      paused: false,
      pausedStep: null,
    },
  };
}

function startBrew(state: MachineState): MachineState {
  if (state.waterPct <= 0) {
    return navigate(state, 'refill-water');
  }
  if (
    state.boilerPhase !== 'ready-brew' ||
    state.sensorErrorCode !== null
  ) {
    return state;
  }

  const recipe = state.recipes[state.selectedDrink];
  const next = navigate(state, 'brew-live');
  return {
    ...next,
    activeBrew: {
      drink: state.selectedDrink,
      elapsedS: 0,
      yieldG: 0,
      pressureBar: recipe.pressureBar,
      tempC: recipe.tempC,
      doneTimerMs: 0,
    },
  };
}

function finishBrew(state: MachineState): MachineState {
  if (!state.activeBrew) return state;
  const brew = state.activeBrew;
  const bean = state.beanPresets.find((preset) => preset.id === state.activeBeanId);
  const next = navigate(state, 'brew-done');
  return {
    ...next,
    activeBrew: { ...brew, doneTimerMs: BREW_DONE_MS },
    prevShot: state.lastShot,
    lastShot: {
      timeS: rounded(brew.elapsedS),
      yieldG: rounded(brew.yieldG),
      pressureBar: brew.pressureBar,
      tempC: brew.tempC,
      beanName: bean?.name ?? state.activeBeanId,
    },
  };
}

function enterSteam(state: MachineState): MachineState {
  const next = navigate(state, 'steam', 1);
  return {
    ...next,
    boilerPhase: state.boilerPhase === 'ready-steam' ? 'ready-steam' : 'heating-steam',
    targetTempC: 140,
    tempEtaS: state.boilerPhase === 'ready-steam' ? 0 : 40,
    tempEtaTotalS: state.boilerPhase === 'ready-steam' ? 0 : 40,
    steam: { active: false, elapsedS: 0, hasSteamed: false },
  };
}

function leaveSteam(state: MachineState): MachineState {
  const next = navigate(state, 'home', 2);
  const targetTempC = state.recipes[state.selectedDrink].tempC;
  const currentTempC = state.currentTempC;
  const diff = currentTempC - targetTempC;

  if (Math.abs(diff) < TEMP_EPSILON) {
    return {
      ...next,
      boilerPhase: 'ready-brew',
      currentTempC: targetTempC,
      targetTempC,
      tempEtaS: 0,
      tempEtaTotalS: 0,
      steam: { ...state.steam, active: false },
    };
  }

  const eta = Math.max(1, Math.ceil(Math.abs(diff) * STEAM_EXIT_SECONDS_PER_C));
  return {
    ...next,
    boilerPhase: diff > 0 ? 'cooling-brew' : 'heating-brew',
    currentTempC,
    targetTempC,
    tempEtaS: eta,
    tempEtaTotalS: eta,
    steam: { ...state.steam, active: false },
  };
}

function enterFlush(state: MachineState): MachineState {
  if (state.waterPct <= 0) {
    return navigate(state, 'refill-water');
  }
  const next = navigate(state, 'flush', 1);
  return {
    ...next,
    flush: { active: false, elapsedS: 0, volumeMl: 0 },
  };
}

function leaveFlush(state: MachineState): MachineState {
  const next = navigate(state, 'home', 3);
  return {
    ...next,
    flush: { ...state.flush, active: false },
  };
}

function leaveRefill(state: MachineState): MachineState {
  return state.screen === 'refill-water'
    ? { ...navigate(state, 'home'), waterPct: 100 }
    : { ...state, waterPct: 100 };
}

function isCooldownFlushActive(state: MachineState): boolean {
  return (
    state.screen === 'flush' &&
    state.flush.active &&
    state.boilerPhase === 'cooling-brew'
  );
}

function advanceBoiler(state: MachineState, dtSeconds: number): MachineState {
  if (
    state.boilerPhase !== 'heating-brew' &&
    state.boilerPhase !== 'cooling-brew' &&
    state.boilerPhase !== 'heating-steam'
  ) {
    return state;
  }

  const rate = isCooldownFlushActive(state) ? COOLDOWN_FLUSH_RATE : 1;
  const thermalDt = dtSeconds * rate;
  const previousEta = state.tempEtaS;
  const remainingS = Math.max(0, previousEta - thermalDt);

  if (remainingS <= 1e-9) {
    const phase = state.boilerPhase === 'heating-steam' ? 'ready-steam' : 'ready-brew';
    return {
      ...state,
      boilerPhase: phase,
      currentTempC: state.targetTempC,
      tempEtaS: 0,
      tempEtaTotalS: 0,
    };
  }

  const ratio = previousEta > 0 ? remainingS / previousEta : 0;
  const nextTemp = state.targetTempC + (state.currentTempC - state.targetTempC) * ratio;
  return {
    ...state,
    currentTempC: nextTemp,
    tempEtaS: remainingS,
  };
}

function advanceBrew(state: MachineState, dtSeconds: number): MachineState {
  const brew = state.activeBrew;
  if (!brew) return state;

  const recipe = state.recipes[brew.drink];
  const elapsedS = brew.elapsedS + dtSeconds;
  const extractSeconds = Math.max(1, recipe.targetTimeS - BREW_RAMP_SECONDS);
  const yieldG = Math.min(
    recipe.yieldG,
    rounded((Math.max(0, elapsedS - BREW_RAMP_SECONDS) / extractSeconds) * recipe.yieldG),
  );
  const advanced = {
    ...state,
    activeBrew: { ...brew, elapsedS, yieldG },
  };

  return elapsedS >= recipe.targetTimeS || yieldG >= recipe.yieldG
    ? finishBrew(advanced)
    : advanced;
}

function advanceDescale(state: MachineState, dtMs: number): MachineState {
  if (!state.descale.active || state.descale.paused || state.descale.step !== 3) {
    return state;
  }

  const remainingS = Math.max(
    0,
    state.descale.remainingS - (dtMs / 1000) * DESCALE_SECONDS_PER_SECOND,
  );
  const finished = remainingS <= 1e-9;
  return {
    ...state,
    focusIndex: finished ? 0 : state.focusIndex,
    descale: {
      ...state.descale,
      step: finished ? 4 : 3,
      remainingS: finished ? 0 : remainingS,
    },
  };
}

function tick(state: MachineState, dtMs: number): MachineState {
  if (dtMs <= 0) return state;

  if (!state.poweredOn) {
    if (state.currentTempC <= AMBIENT_TEMP_C) return state;
    const cooled = Math.max(
      AMBIENT_TEMP_C,
      state.currentTempC - (dtMs / 1000) * POWER_OFF_COOL_RATE_C_PER_S,
    );
    return cooled === state.currentTempC ? state : { ...state, currentTempC: cooled };
  }

  if (state.screen === 'standby' || state.screen === 'sensor-error') {
    return state;
  }

  const brewTimerMs =
    state.screen === 'brew-live' && state.activeBrew
      ? Math.max(
          0,
          state.recipes[state.activeBrew.drink].targetTimeS * 1000 -
            state.activeBrew.elapsedS * 1000,
        )
      : null;
  const thermalRate = isCooldownFlushActive(state) ? COOLDOWN_FLUSH_RATE : 1;
  const phaseTimerMs = state.tempEtaS > 0 ? (state.tempEtaS * 1000) / thermalRate : null;
  const sliceMs = Math.min(
    dtMs,
    ...[brewTimerMs, phaseTimerMs].filter((value): value is number => value !== null && value > 0),
  );
  const wasBrewDone = state.screen === 'brew-done';
  let next = advanceBoiler(state, sliceMs / 1000);

  if (next.boilerPhase === 'steaming' && next.steam.active) {
    next = {
      ...next,
      steam: { ...next.steam, elapsedS: next.steam.elapsedS + dtMs / 1000 },
    };
  }
  if (next.screen === 'flush' && next.flush.active) {
    const reachedReady = next.boilerPhase === 'ready-brew' && isCooldownFlushActive(state);
    // Once cooling finishes mid-tick, only bill water up to the ready instant.
    const dtS = (reachedReady ? sliceMs : dtMs) / 1000;
    const elapsedS = next.flush.elapsedS + dtS;
    next = {
      ...next,
      flush: {
        active: !reachedReady,
        elapsedS,
        volumeMl: rounded(elapsedS * FLUSH_ML_PER_SECOND),
      },
    };
  }
  if (next.screen === 'brew-live') next = advanceBrew(next, dtMs / 1000);
  if (next.screen === 'descale-step') next = advanceDescale(next, dtMs);

  if (wasBrewDone && next.screen === 'brew-done' && next.activeBrew) {
    const doneTimerMs = Math.max(0, next.activeBrew.doneTimerMs - dtMs);
    next = {
      ...next,
      activeBrew: { ...next.activeBrew, doneTimerMs },
    };
    if (doneTimerMs === 0) next = navigate(next, 'brew-result');
  }

  return next;
}

function reduceOnboarding(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'PRESS_HOME' || action.type === 'PRESS_LONG') return state;
  if (action.type === 'ROTATE') {
    return {
      ...state,
      focusIndex: state.focusIndex === 0 ? 1 : 0,
      experienceMode: state.focusIndex === 0 ? 'pro' : 'simple',
    };
  }
  if (action.type !== 'PRESS_SHORT') return state;

  return {
    ...navigate(state, 'home', 0),
    experienceMode: state.focusIndex === 0 ? 'simple' : 'pro',
    hasCompletedOnboarding: true,
  };
}

function reduceHome(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'PRESS_HOME') return state;
  if (action.type === 'PRESS_LONG') return navigate(state, 'standby');
  if (action.type === 'ROTATE') {
    return moveFocus(state, action.delta, state.descaleDue && state.descalePromptShown ? 5 : 4);
  }
  if (action.type !== 'PRESS_SHORT') return state;

  switch (state.focusIndex) {
    case 0:
    case 1: {
      const selectedDrink: DrinkKind = state.focusIndex === 0 ? 'espresso' : 'double';
      const next = {
        ...navigate(state, 'brew-setup', brewStartFocus(state.experienceMode)),
        selectedDrink,
      };
      return next.boilerPhase === 'ready-brew'
        ? syncBoilerToTemp(next, next.recipes[selectedDrink].tempC)
        : next;
    }
    case 2:
      return enterSteam(state);
    case 3:
      return enterFlush(state);
    case 4:
      return navigate(state, 'settings', 1);
    case 5:
      return state.descaleDue && state.descalePromptShown
        ? navigate(state, 'descale-due')
        : state;
    default:
      return state;
  }
}

function reduceBrewSetup(state: MachineState, action: MachineAction): MachineState {
  const fields = BREW_FIELDS[state.experienceMode];
  const maxFocus = fields.length + 1;

  if (action.type === 'PRESS_HOME') {
    const reverted = state.editingField ? revertEdit(state) : state;
    return navigate(reverted, 'home', state.selectedDrink === 'espresso' ? 0 : 1);
  }
  if (action.type === 'PRESS_LONG') {
    return state.editingField
      ? revertEdit(state)
      : navigate(state, 'home', state.selectedDrink === 'espresso' ? 0 : 1);
  }
  if (action.type === 'ROTATE') {
    return state.editingField ? editValue(state, action.delta) : moveFocus(state, action.delta, maxFocus);
  }
  if (action.type !== 'PRESS_SHORT') return state;

  if (state.editingField) return commitEdit(state);
  if (state.focusIndex === 0) {
    return navigate(state, 'home', state.selectedDrink === 'espresso' ? 0 : 1);
  }
  if (state.focusIndex >= 1 && state.focusIndex <= fields.length) {
    const field = fields[state.focusIndex - 1];
    return field ? beginEdit(state, field) : state;
  }
  if (state.focusIndex === maxFocus) return startBrew(state);
  return state;
}

function reduceBrewResult(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'PRESS_HOME' || action.type === 'PRESS_LONG') {
    return { ...navigate(state, 'home', state.selectedDrink === 'espresso' ? 0 : 1), activeBrew: null };
  }
  if (action.type === 'ROTATE') {
    return moveFocus(state, action.delta, 1);
  }
  if (action.type !== 'PRESS_SHORT') return state;

  switch (state.focusIndex) {
    case 0:
      return { ...navigate(state, 'home', state.selectedDrink === 'espresso' ? 0 : 1), activeBrew: null };
    case 1:
      return { ...navigate(state, 'brew-setup', 1), activeBrew: null };
    default:
      return state;
  }
}

function reduceFlush(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'PRESS_HOME' || action.type === 'PRESS_LONG') return leaveFlush(state);
  if (action.type === 'ROTATE') return moveFocus(state, action.delta, 1);
  if (action.type !== 'PRESS_SHORT') return state;

  if (state.focusIndex === 0) return leaveFlush(state);
  if (state.waterPct <= 0) return navigate(state, 'refill-water');
  if (state.boilerPhase !== 'ready-brew' && state.boilerPhase !== 'cooling-brew') return state;

  if (state.flush.active) {
    return { ...state, flush: { ...state.flush, active: false } };
  }
  return { ...state, flush: { active: true, elapsedS: 0, volumeMl: 0 } };
}

function reduceSteam(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'PRESS_HOME' || action.type === 'PRESS_LONG') return leaveSteam(state);
  if (action.type === 'ROTATE') return moveFocus(state, action.delta, 1);
  if (action.type !== 'PRESS_SHORT') return state;

  if (state.focusIndex === 0) return leaveSteam(state);
  if (state.boilerPhase === 'ready-steam') {
    return {
      ...state,
      boilerPhase: 'steaming',
      steam: { active: true, elapsedS: 0, hasSteamed: true },
    };
  }
  if (state.boilerPhase === 'steaming') {
    return {
      ...state,
      boilerPhase: 'ready-steam',
      focusIndex: 0,
      steam: { ...state.steam, active: false, hasSteamed: true },
    };
  }
  return state;
}

function reduceSettings(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'PRESS_HOME' || action.type === 'PRESS_LONG') return navigate(state, 'home', 4);
  if (action.type === 'ROTATE') return moveFocus(state, action.delta, 5);
  if (action.type !== 'PRESS_SHORT') return state;

  switch (state.focusIndex) {
    case 0:
      return navigate(state, 'home', 4);
    case 1:
      return {
        ...state,
        experienceMode: state.experienceMode === 'simple' ? 'pro' : 'simple',
      };
    case 2:
      return state.descaleDue ? navigate(state, 'descale-due') : startDescale(state);
    case 3:
      return { ...navigate(state, 'under-dev'), underDevFeature: 'BACKFLUSH' };
    case 4:
      return navigate(state, 'dial-in-log');
    case 5:
      return { ...state, soundEnabled: !state.soundEnabled };
    default:
      return state;
  }
}

function reduceDialInLog(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'PRESS_HOME') return navigate(state, 'home', 4);
  if (action.type === 'PRESS_LONG') {
    return navigate(state, 'settings', 4);
  }
  if (action.type === 'ROTATE') {
    return moveFocus(state, action.delta, 3);
  }
  if (action.type !== 'PRESS_SHORT') return state;

  switch (state.focusIndex) {
    case 0:
      return navigate(state, 'settings', 4);
    case 1:
      return { ...state, dialInEnabled: !state.dialInEnabled };
    case 2: {
      const withSnapshot = snapshotRecipes(state);
      const currentIndex = withSnapshot.beanPresets.findIndex(
        (bean) => bean.id === withSnapshot.activeBeanId,
      );
      const bean = withSnapshot.beanPresets[(currentIndex + 1) % withSnapshot.beanPresets.length];
      const updated: MachineState = {
        ...withSnapshot,
        activeBeanId: bean.id,
        recipes: {
          espresso: { ...bean.recipe },
          double: { ...bean.recipe, yieldG: rounded(bean.recipe.yieldG * 1.5) },
        },
      };
      return updated.boilerPhase === 'ready-brew'
        ? syncBoilerToTemp(updated, bean.recipe.tempC)
        : updated;
    }
    case 3:
      return state.previousRecipes
        ? {
            ...state,
            recipes: copyRecipes(state.previousRecipes),
            previousRecipes: null,
          }
        : state;
    default:
      return state;
  }
}

function reduceDescaleDue(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'ROTATE') return moveFocus(state, action.delta, 1);
  if (action.type === 'PRESS_HOME' || action.type === 'PRESS_LONG') {
    return { ...navigate(state, 'home', 5), descalePromptShown: true };
  }
  if (action.type !== 'PRESS_SHORT') return state;

  if (state.focusIndex === 0) {
    return { ...navigate(state, 'home', 5), descalePromptShown: true };
  }
  return startDescale(state);
}

function openDescaleCancel(state: MachineState): MachineState {
  const next = navigate(state, 'descale-cancel');
  return {
    ...next,
    descale: {
      ...state.descale,
      paused: true,
      pausedStep: state.descale.step,
    },
  };
}

function abortDescale(state: MachineState): MachineState {
  const next = navigate(state, 'home', state.descaleDue ? 5 : 4);
  return {
    ...next,
    descale: {
      active: false,
      step: 1,
      remainingS: 760,
      paused: false,
      pausedStep: null,
    },
  };
}

function reduceDescaleStep(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'PRESS_HOME') return abortDescale(state);
  if (action.type === 'PRESS_LONG') {
    return state.descale.step === 5 ? state : openDescaleCancel(state);
  }
  if (action.type === 'ROTATE') {
    return moveFocus(state, action.delta, state.descale.step === 5 ? 0 : 1);
  }
  if (action.type !== 'PRESS_SHORT') return state;

  if (state.focusIndex === 1 && state.descale.step !== 5) return openDescaleCancel(state);
  if (state.focusIndex !== 0) return state;

  switch (state.descale.step) {
    case 1:
    case 2:
    case 4: {
      const step = (state.descale.step + 1) as DescaleStep;
      if (step === 5) {
        return {
          ...state,
          waterPct: 100,
          descaleDue: false,
          descalePromptShown: false,
          descale: { ...state.descale, step, remainingS: 0 },
        };
      }
      return {
        ...state,
        descale: {
          ...state.descale,
          step,
          remainingS: step === 3 ? 760 : state.descale.remainingS,
        },
      };
    }
    case 3:
      return state;
    case 5: {
      const next = navigate(state, 'home');
      return {
        ...next,
        waterPct: 100,
        descaleDue: false,
        descalePromptShown: false,
        descale: {
          ...state.descale,
          active: false,
          remainingS: 0,
          paused: false,
          pausedStep: null,
        },
      };
    }
  }
}

function reduceDescaleCancel(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'ROTATE') return moveFocus(state, action.delta, 1);
  if (action.type === 'PRESS_HOME') return abortDescale(state);
  if (action.type === 'PRESS_LONG' || action.type === 'PRESS_SHORT') {
    if (action.type === 'PRESS_LONG' || state.focusIndex === 0) {
      const next = navigate(state, 'descale-step');
      return {
        ...next,
        descale: {
          ...state.descale,
          step: state.descale.pausedStep ?? state.descale.step,
          paused: false,
          pausedStep: null,
        },
      };
    }
    return abortDescale(state);
  }
  return state;
}

function reduceAction(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'TICK') return tick(state, action.dtMs);
  if (action.type === 'REFILL_WATER') return leaveRefill(state);
  if (action.type === 'TOGGLE_SOUND') {
    return { ...state, soundEnabled: !state.soundEnabled };
  }
  if (action.type === 'TOGGLE_POWER') {
    if (state.poweredOn) {
      return {
        ...state,
        poweredOn: false,
        editingField: null,
        editBackupValue: null,
        activeBrew: null,
        steam: { ...state.steam, active: false },
        flush: { ...state.flush, active: false },
      };
    }

    const desiredTempC = state.recipes[state.selectedDrink].tempC;
    const diff = desiredTempC - state.currentTempC;
    const isAtTarget = Math.abs(diff) < TEMP_EPSILON;
    const eta = isAtTarget ? 0 : Math.max(4, Math.round(Math.abs(diff) * 2.11));
    const targetScreen: ScreenId = state.sensorErrorCode !== null
      ? 'sensor-error'
      : state.hasCompletedOnboarding
        ? 'home'
        : 'onboarding';
    return {
      ...navigate(state, targetScreen, 0),
      poweredOn: true,
      targetTempC: desiredTempC,
      boilerPhase: isAtTarget ? 'ready-brew' : diff > 0 ? 'heating-brew' : 'cooling-brew',
      tempEtaS: eta,
      tempEtaTotalS: eta,
    };
  }

  if (!state.poweredOn) return state;
  if (state.screen === 'sensor-error') return state;

  if (state.screen === 'standby') {
    return action.type === 'ROTATE' || action.type === 'PRESS_SHORT' || action.type === 'PRESS_LONG'
      ? navigate(state, 'home')
      : state;
  }
  if (state.screen === 'refill-water') {
    if (action.type === 'PRESS_HOME') return navigate(state, 'home');
    return action.type === 'PRESS_SHORT' || action.type === 'PRESS_LONG'
      ? leaveRefill(state)
      : state;
  }
  if (state.screen === 'under-dev') {
    if (action.type === 'PRESS_HOME') return navigate(state, 'home', 4);
    if (action.type !== 'PRESS_SHORT' && action.type !== 'PRESS_LONG') return state;
    return navigate(state, 'settings', 3);
  }
  if (state.screen === 'brew-live') {
    if (action.type === 'PRESS_HOME') {
      return { ...navigate(state, 'home'), activeBrew: null };
    }
    if (action.type === 'PRESS_SHORT' || action.type === 'PRESS_LONG') return finishBrew(state);
    return state;
  }
  if (state.screen === 'brew-done') {
    if (action.type === 'PRESS_HOME') {
      return { ...navigate(state, 'home'), activeBrew: null };
    }
    return state;
  }

  switch (state.screen) {
    case 'onboarding':
      return reduceOnboarding(state, action);
    case 'home':
      return reduceHome(state, action);
    case 'brew-setup':
      return reduceBrewSetup(state, action);
    case 'brew-result':
      return reduceBrewResult(state, action);
    case 'steam':
      return reduceSteam(state, action);
    case 'flush':
      return reduceFlush(state, action);
    case 'settings':
      return reduceSettings(state, action);
    case 'dial-in-log':
      return reduceDialInLog(state, action);
    case 'descale-due':
      return reduceDescaleDue(state, action);
    case 'descale-step':
      return reduceDescaleStep(state, action);
    case 'descale-cancel':
      return reduceDescaleCancel(state, action);
    default:
      return state;
  }
}

export function machineReducer(state: MachineState, action: MachineAction): MachineState {
  if (action.type === 'LOAD_SCENARIO') return createInitialState(action.scenario);
  if (action.type === 'RESET_COUNTERS') {
    return { ...state, actionCount: 0, turnCount: 0, clickCount: 0 };
  }

  const next = reduceAction(state, action);
  const isUserAction =
    action.type === 'ROTATE' ||
    action.type === 'PRESS_SHORT' ||
    action.type === 'PRESS_LONG' ||
    action.type === 'PRESS_HOME' ||
    action.type === 'TOGGLE_POWER';
  return {
    ...next,
    actionCount: state.actionCount + (isUserAction ? 1 : 0),
    turnCount: state.turnCount + (action.type === 'ROTATE' ? 1 : 0),
    clickCount: state.clickCount + (action.type === 'PRESS_SHORT' ? 1 : 0),
  };
}

export default machineReducer;
