// Storybook-only settings; imports of the actual hook are remapped by Metro in
// catalogue mode. Extend this fixture when a story needs another preference.
import type { SettingsContextType } from '@/context/SettingsContext';

const settings = {
  units: 'metric',
  weightUnit: 'kg',
  heightUnit: 'cm',
  theme: 'kinetic-scope',
  themePlated: true,
  themeBackground: true,
  energyUnit: 'kcal',
  labelEnergyUnit: 'kcal',
  includeFiberInCarbs: true,
  showFoodWeightUnits: true,
  intuitiveEatingMode: false,
  isLoading: false,
  anonymousBugReport: false,
} as const satisfies Partial<SettingsContextType>;

export function useSettings() {
  return settings;
}
