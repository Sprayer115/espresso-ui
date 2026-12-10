export type ScreenId =
  | 'onboarding'
  | 'standby'
  | 'home'
  | 'brew-setup'
  | 'brew-live'
  | 'brew-done'
  | 'brew-result'
  | 'steam'
  | 'flush'
  | 'settings'
  | 'dial-in-log'
  | 'descale-due'
  | 'descale-step'
  | 'descale-cancel'
  | 'refill-water'
  | 'sensor-error'
  | 'under-dev';

export type ExperienceMode = 'simple' | 'pro';
export type DrinkKind = 'espresso' | 'double';

export type BoilerPhase =
  | 'heating-brew'
  | 'ready-brew'
  | 'cooling-brew'
  | 'heating-steam'
  | 'ready-steam'
  | 'steaming';

export type DescaleStep = 1 | 2 | 3 | 4 | 5;

export type ScenarioId =
  | 'room-temperature'
  | 'ready-usual'
  | 'cold-heating'
  | 'overheat-101'
  | 'post-steam-cooldown'
  | 'dial-in-sour'
  | 'descale-due'
  | 'low-water'
  | 'sensor-error';

export interface BrewRecipe {
  pressureBar: number;
  yieldG: number;
  tempC: number;
  preInfS: number;
  targetTimeS: number;
}

export interface ShotMetrics {
  timeS: number;
  yieldG: number;
  pressureBar: number;
  tempC: number;
  beanName: string;
}

export interface BeanPreset {
  id: string;
  name: string;
  recipe: BrewRecipe;
}

export interface ActiveBrewState {
  drink: DrinkKind;
  elapsedS: number;
  yieldG: number;
  pressureBar: number;
  tempC: number;
  doneTimerMs: number;
}

export interface SteamState {
  active: boolean;
  elapsedS: number;
  hasSteamed: boolean;
}

export interface FlushState {
  active: boolean;
  elapsedS: number;
  volumeMl: number;
}

export interface DescaleState {
  active: boolean;
  step: DescaleStep;
  remainingS: number;
  paused: boolean;
  pausedStep: DescaleStep | null;
}

export interface MachineState {
  poweredOn: boolean;
  screen: ScreenId;
  previousScreen: ScreenId;
  focusIndex: number;
  experienceMode: ExperienceMode;
  hasCompletedOnboarding: boolean;
  editingField: 'pressureBar' | 'yieldG' | 'tempC' | 'preInfS' | null;
  editBackupValue: number | null;

  selectedDrink: DrinkKind;
  recipes: Record<DrinkKind, BrewRecipe>;
  previousRecipes: Record<DrinkKind, BrewRecipe> | null;

  boilerPhase: BoilerPhase;
  currentTempC: number;
  targetTempC: number;
  tempEtaS: number;
  tempEtaTotalS: number;

  waterPct: number;
  descaleDue: boolean;
  descalePromptShown: boolean;
  sensorErrorCode: string | null;

  dialInEnabled: boolean;
  soundEnabled: boolean;
  activeBeanId: string;
  beanPresets: BeanPreset[];

  lastShot: ShotMetrics | null;
  prevShot: ShotMetrics | null;

  activeBrew: ActiveBrewState | null;
  steam: SteamState;
  flush: FlushState;
  descale: DescaleState;
  underDevFeature: string | null;

  actionCount: number;
  turnCount: number;
  clickCount: number;
  activeScenario: ScenarioId;
}

export type MachineAction =
  | { type: 'ROTATE'; delta: 1 | -1 }
  | { type: 'PRESS_SHORT' }
  | { type: 'PRESS_LONG' }
  | { type: 'PRESS_HOME' }
  | { type: 'TOGGLE_POWER' }
  | { type: 'TICK'; dtMs: number }
  | { type: 'LOAD_SCENARIO'; scenario: ScenarioId }
  | { type: 'REFILL_WATER' }
  | { type: 'RESET_COUNTERS' }
  | { type: 'TOGGLE_SOUND' };
