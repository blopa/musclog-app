// The theme module also exports a database-backed getTheme() helper. Stories
// use ThemeScope instead; if that helper is called, supply only preview defaults.
export const SettingsService = {
  getThemePreference: async () => 'kinetic-scope',
  get: async () => true,
};
