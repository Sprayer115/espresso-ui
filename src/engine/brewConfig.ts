import type { ExperienceMode } from './types';

export type BrewField = 'pressureBar' | 'yieldG' | 'tempC' | 'preInfS';

export const BREW_FIELDS: Record<ExperienceMode, readonly BrewField[]> = {
  simple: ['yieldG', 'tempC'],
  pro: ['pressureBar', 'yieldG', 'tempC', 'preInfS'],
};

export const brewStartFocus = (mode: ExperienceMode): number =>
  BREW_FIELDS[mode].length + 1;
