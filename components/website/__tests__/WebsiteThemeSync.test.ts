/**
 * @jest-environment jsdom
 */

import { render } from '@testing-library/react';
import { createElement } from 'react';

import { WebsiteThemeSync } from '@/components/website/WebsiteThemeSync';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import {
  recordResolvedTheme,
  setMirroredThemeBackground,
  setMirroredThemePlated,
  setMirroredThemePreference,
} from '@/utils/themeMirror';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    set: jest.fn(() => Promise.resolve()),
    setTheme: jest.fn(() => Promise.resolve()),
  },
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: jest.fn(),
}));

const mockUseSettings = useSettings as jest.Mock;
const mockSet = SettingsService.set as jest.Mock;
const mockSetTheme = SettingsService.setTheme as jest.Mock;

describe('WebsiteThemeSync', () => {
  beforeEach(() => {
    mockSet.mockClear();
    mockSetTheme.mockClear();
    recordResolvedTheme('kinetic-volt', 'kinetic-volt', undefined, null, null);
    setMirroredThemePreference('kinetic-volt');
  });

  it('writes the website choice back when the readable row still holds an older theme', () => {
    mockUseSettings.mockReturnValue({ isLoading: false, theme: 'kinetic-blush' });

    render(createElement(WebsiteThemeSync));

    expect(mockSetTheme).toHaveBeenCalledTimes(1);
    expect(mockSetTheme).toHaveBeenCalledWith('kinetic-volt');
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('does nothing while the row cannot be read', () => {
    mockUseSettings.mockReturnValue({ isLoading: true, theme: 'system' });

    render(createElement(WebsiteThemeSync));

    expect(mockSetTheme).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('does nothing when the row already agrees', () => {
    mockUseSettings.mockReturnValue({
      isLoading: false,
      theme: 'kinetic-volt',
      themePlated: null,
      themeBackground: null,
    });

    render(createElement(WebsiteThemeSync));

    expect(mockSetTheme).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('syncs mirrored plated and background flags when they differ from settings', () => {
    setMirroredThemePlated(true);
    setMirroredThemeBackground(false);
    mockUseSettings.mockReturnValue({
      isLoading: false,
      theme: 'kinetic-volt',
      themePlated: false,
      themeBackground: null,
    });

    render(createElement(WebsiteThemeSync));

    expect(mockSetTheme).not.toHaveBeenCalled();
    expect(mockSet).toHaveBeenCalledTimes(2);
    expect(mockSet).toHaveBeenCalledWith(SETTINGS.themePlated, true);
    expect(mockSet).toHaveBeenCalledWith(SETTINGS.themeBackground, false);
  });

  it('does not rewrite plated or background flags when settings already match', () => {
    setMirroredThemePlated(true);
    setMirroredThemeBackground(false);
    mockUseSettings.mockReturnValue({
      isLoading: false,
      theme: 'kinetic-volt',
      themePlated: true,
      themeBackground: false,
    });

    render(createElement(WebsiteThemeSync));

    expect(mockSet).not.toHaveBeenCalled();
  });
});
