import type { MachineState } from './types';

const homeItems = ['Espresso', 'Double espresso', 'Steam', 'Flush', 'Settings', 'Descale alert'];
const settingsItems = [
  ['Mode', (s: MachineState) => s.experienceMode === 'simple' ? 'Simple' : 'Pro'],
  ['Descale', (s: MachineState) => s.descaleDue ? 'due' : 'okay'],
  ['Backflush', () => 'clean brew group'],
  ['Dial-in', (s: MachineState) => s.dialInEnabled ? 'on' : 'off'],
  ['Sound', (s: MachineState) => s.soundEnabled ? 'on' : 'off'],
] as const;

const fieldNames = { pressureBar: 'Pressure', yieldG: 'Amount', tempC: 'Temperature', preInfS: 'Pre-infusion' } as const;
const fieldUnits = { pressureBar: 'bar', yieldG: 'grams', tempC: 'degrees Celsius', preInfS: 'seconds' } as const;

export function rotaryAnnouncement(state: MachineState): string {
  if (!state.poweredOn) return 'Machine powered off';
  if (state.screen === 'onboarding') return `Rotary tutorial. ${state.experienceMode === 'simple' ? 'Simple' : 'Pro'} selected. Turn to switch, press to start.`;
  if (state.screen === 'home') return `Home. ${homeItems[state.focusIndex] ?? 'Espresso'} selected.`;
  if (state.screen === 'settings') {
    if (state.focusIndex === 0) return 'Settings. Back selected.';
    const item = settingsItems[state.focusIndex - 1];
    return item ? `Settings. ${item[0]}, ${item[1](state)}. Item ${state.focusIndex} of 5.` : 'Settings';
  }
  if (state.screen === 'brew-setup') {
    const recipe = state.recipes[state.selectedDrink];
    if (state.editingField) {
      const field = state.editingField;
      return `${state.selectedDrink} setup. ${fieldNames[field]}, editing, ${recipe[field]} ${fieldUnits[field]}.`;
    }
    const maxFocus = state.experienceMode === 'simple' ? 3 : 5;
    if (state.focusIndex === maxFocus) return `${state.selectedDrink} setup. Start selected.`;
    if (state.focusIndex === 0) return `${state.selectedDrink} setup. Back selected.`;
    const field = state.experienceMode === 'simple'
      ? (['yieldG', 'tempC'] as const)[state.focusIndex - 1]
      : (['pressureBar', 'yieldG', 'tempC', 'preInfS'] as const)[state.focusIndex - 1];
    return field ? `${state.selectedDrink} setup. ${fieldNames[field]}, ${recipe[field]} ${fieldUnits[field]}.` : `${state.selectedDrink} setup.`;
  }
  if (state.screen === 'brew-result') return `Shot result. ${state.focusIndex === 0 ? 'Done' : 'Adjust recipe'} selected.`;
  return `${state.screen.replaceAll('-', ' ')}.`;
}
