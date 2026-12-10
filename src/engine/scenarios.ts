import type {
  BeanPreset,
  BrewRecipe,
  MachineState,
  ScenarioId,
  ShotMetrics,
} from './types';

const cloneRecipe = (recipe: BrewRecipe): BrewRecipe => ({ ...recipe });

export const BEAN_PRESETS: BeanPreset[] = [
  {
    id: 'house-espresso',
    name: 'House Espresso',
    recipe: {
      pressureBar: 9,
      yieldG: 36,
      tempC: 93,
      preInfS: 3,
      targetTimeS: 28,
    },
  },
  {
    id: 'ethiopia-light',
    name: 'Ethiopia Light',
    recipe: {
      pressureBar: 8.5,
      yieldG: 40,
      tempC: 94,
      preInfS: 5,
      targetTimeS: 30,
    },
  },
  {
    id: 'colombia-washed',
    name: 'Colombia Washed',
    recipe: {
      pressureBar: 9.5,
      yieldG: 38,
      tempC: 92.5,
      preInfS: 2,
      targetTimeS: 27,
    },
  },
];

const cloneBeanPresets = (): BeanPreset[] =>
  BEAN_PRESETS.map((bean) => ({ ...bean, recipe: cloneRecipe(bean.recipe) }));

function baseState(scenario: ScenarioId): MachineState {
  const beanPresets = cloneBeanPresets();
  const recipe = cloneRecipe(beanPresets[0].recipe);

  return {
    poweredOn: true,
    screen: 'home',
    previousScreen: 'home',
    focusIndex: 0,
    experienceMode: 'pro',
    hasCompletedOnboarding: true,
    editingField: null,
    editBackupValue: null,
    selectedDrink: 'espresso',
    recipes: {
      espresso: cloneRecipe(recipe),
      double: { ...recipe, yieldG: 54, preInfS: 4 },
    },
    previousRecipes: null,
    boilerPhase: 'ready-brew',
    currentTempC: 93,
    targetTempC: 93,
    tempEtaS: 0,
    tempEtaTotalS: 0,
    waterPct: 75,
    descaleDue: false,
    descalePromptShown: false,
    sensorErrorCode: null,
    dialInEnabled: false,
    soundEnabled: true,
    activeBeanId: beanPresets[0].id,
    beanPresets,
    lastShot: null,
    prevShot: null,
    activeBrew: null,
    steam: { active: false, elapsedS: 0, hasSteamed: false },
    flush: { active: false, elapsedS: 0, volumeMl: 0 },
    descale: {
      active: false,
      step: 1,
      remainingS: 760,
      paused: false,
      pausedStep: null,
    },
    underDevFeature: null,
    actionCount: 0,
    turnCount: 0,
    clickCount: 0,
    activeScenario: scenario,
  };
}

function shot(
  beanPresets: BeanPreset[],
  timeS: number,
  yieldG: number,
  pressureBar: number,
  tempC: number,
): ShotMetrics {
  return {
    timeS,
    yieldG,
    pressureBar,
    tempC,
    beanName: beanPresets[0].name,
  };
}

/** Every scenario is freshly allocated so runs and tests cannot share mutable state. */
export function createInitialState(scenario: ScenarioId = 'ready-usual'): MachineState {
  const state = baseState(scenario);

  switch (scenario) {
    case 'room-temperature':
      return {
        ...state,
        poweredOn: false,
        experienceMode: 'simple',
        hasCompletedOnboarding: false,
        boilerPhase: 'heating-brew',
        currentTempC: 22,
        tempEtaS: 150,
        tempEtaTotalS: 150,
      };
    case 'ready-usual':
      return state;
    case 'cold-heating':
      return {
        ...state,
        boilerPhase: 'heating-brew',
        currentTempC: 64,
        tempEtaS: 130,
        tempEtaTotalS: 150,
      };
    case 'overheat-101':
      return {
        ...state,
        boilerPhase: 'cooling-brew',
        currentTempC: 101,
        tempEtaS: 50,
        tempEtaTotalS: 60,
      };
    case 'post-steam-cooldown':
      return {
        ...state,
        boilerPhase: 'cooling-brew',
        currentTempC: 118,
        tempEtaS: 50,
        tempEtaTotalS: 50,
        steam: { active: false, elapsedS: 18, hasSteamed: true },
      };
    case 'dial-in-sour': {
      state.dialInEnabled = true;
      state.lastShot = shot(state.beanPresets, 19, 42, 9, 93);
      state.prevShot = shot(state.beanPresets, 25, 38, 9, 93);
      return state;
    }
    case 'descale-due':
      return {
        ...state,
        descaleDue: true,
        descalePromptShown: true,
      };
    case 'low-water':
      return { ...state, waterPct: 0, screen: 'refill-water', focusIndex: 0 };
    case 'sensor-error':
      return {
        ...state,
        screen: 'sensor-error',
        sensorErrorCode: 'E03',
        boilerPhase: 'heating-brew',
        currentTempC: 64,
        tempEtaS: 0,
        tempEtaTotalS: 0,
      };
  }
}
