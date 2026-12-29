import { THEME_IDS } from '@/constants/settings';
import { THEME_DEFINITIONS } from '@/theme.registry';
import { getThemeMode, normalizeThemeOption, resolveThemeId } from '@/utils/themeSelection';

describe('named theme selection', () => {
  it('keeps every named theme and rejects unknown stored values', () => {
    expect(THEME_IDS).toEqual(Object.keys(THEME_DEFINITIONS));
    for (const themeId of THEME_IDS) {
      expect(normalizeThemeOption(themeId)).toBe(themeId);
    }
    expect(normalizeThemeOption('neon-surprise')).toBe('system');
    expect(normalizeThemeOption('toString')).toBe('system');
    expect(normalizeThemeOption(undefined)).toBe('system');
  });

  it('maps legacy dark and light values without losing the existing preference', () => {
    expect(normalizeThemeOption('dark')).toBe('kinetic-depth');
    expect(normalizeThemeOption('light')).toBe('kinetic-light');
  });

  it('uses Kinetic Light or Kinetic Depth for system and preserves explicit themes', () => {
    expect(resolveThemeId('system', 'light')).toBe('kinetic-light');
    expect(resolveThemeId('system', 'dark')).toBe('kinetic-depth');
    expect(resolveThemeId('system', null)).toBe('kinetic-depth');
    expect(resolveThemeId('kinetic-shock', 'light')).toBe('kinetic-shock');
    expect(resolveThemeId('kinetic-volt', 'light')).toBe('kinetic-volt');
  });

  it('derives every display mode from the canonical registry', () => {
    for (const themeId of THEME_IDS) {
      expect(getThemeMode(themeId)).toBe(THEME_DEFINITIONS[themeId].mode);
    }
  });
});
