export const AI_SETTINGS_ROUTE = '/app/settings';

export const aiSettingsHref = () =>
  ({ pathname: AI_SETTINGS_ROUTE, params: { openAi: String(Date.now()) } }) as const;
