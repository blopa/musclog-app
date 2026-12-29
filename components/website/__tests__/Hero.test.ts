/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import { existsSync } from 'fs';
import { join } from 'path';
import { FLAT_SKIN, PLATED_SKIN } from 'platework/theme/skin';
import { createElement } from 'react';

import { Hero, Themes } from '@/app/(website)/[locale]/index.web';
import { THEME_IDS } from '@/constants/settings';
import { useTheme, useThemeId } from '@/hooks/useTheme';
import { DEFAULT_THEME_BY_MODE, NEW_INSTALL_LOOK } from '@/theme.registry';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn(), useThemeId: jest.fn() }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('expo-router', () => ({ Link: 'a' }));
jest.mock('lucide-react-native', () => ({ Code2: () => null, ArrowRight: () => null }));
jest.mock('platework/src/skin/DecorLayer', () => ({ DecorLayer: () => null }));
jest.mock('@/components/website/StoreButtons', () => ({ StoreButtons: () => null }));
jest.mock('@/components/website/WebsiteLoggy', () => ({ WebsiteLoggy: () => null }));
jest.mock('@/components/website/WebsiteStructuredData', () => ({}));
jest.mock('@/components/website/WebsiteWrapper', () => ({}));

function drawSkin(skin: typeof FLAT_SKIN | typeof PLATED_SKIN) {
  jest.mocked(useTheme).mockReturnValue({ skin } as unknown as ReturnType<typeof useTheme>);
}

const src = (alt: string) => screen.getByAltText(alt).getAttribute('src');

describe('website hero screenshot', () => {
  beforeEach(() => drawSkin(FLAT_SKIN));

  it('updates the rendered image for every active palette without remounting', () => {
    jest.mocked(useThemeId).mockReturnValue(THEME_IDS[0]);
    const { rerender } = render(createElement(Hero));

    for (const themeId of THEME_IDS) {
      jest.mocked(useThemeId).mockReturnValue(themeId);
      rerender(createElement(Hero));
      expect(screen.getByAltText('screenshotAlt').getAttribute('src')).toBe(
        `/images/themes/${themeId}.webp`
      );
      expect(existsSync(join(process.cwd(), 'public/images/themes', `${themeId}.webp`))).toBe(true);
    }
  });

  it('uses the resolved palette when system appearance changes', () => {
    jest.mocked(useThemeId).mockReturnValue(DEFAULT_THEME_BY_MODE.light);
    const { rerender } = render(createElement(Hero));
    expect(screen.getByAltText('screenshotAlt').getAttribute('src')).toBe(
      `/images/themes/${DEFAULT_THEME_BY_MODE.light}.webp`
    );

    jest.mocked(useThemeId).mockReturnValue(DEFAULT_THEME_BY_MODE.dark);
    rerender(createElement(Hero));
    expect(screen.getByAltText('screenshotAlt').getAttribute('src')).toBe(
      `/images/themes/${DEFAULT_THEME_BY_MODE.dark}.webp`
    );
  });

  it('shows the plated capture for the look a first visit opens in', () => {
    drawSkin(PLATED_SKIN);
    jest.mocked(useThemeId).mockReturnValue(NEW_INSTALL_LOOK.themeId as never);
    const { rerender } = render(createElement(Hero));

    expect(src('screenshotAlt')).toBe('/images/phone/screenshot-1.png');
    expect(existsSync(join(process.cwd(), 'public/images/phone/screenshot-1.png'))).toBe(true);

    drawSkin(FLAT_SKIN);
    rerender(createElement(Hero));
    expect(src('screenshotAlt')).toBe(`/images/themes/${NEW_INSTALL_LOOK.themeId}.webp`);
  });

  it('mutes the side screens only away from the theme they were captured in', () => {
    const sideFilter = () => screen.getByAltText('today.alt').parentElement!.parentElement!.style;
    jest.mocked(useThemeId).mockReturnValue(NEW_INSTALL_LOOK.themeId as never);
    const { rerender } = render(createElement(Hero));
    expect(sideFilter().filter).toBe('');

    jest.mocked(useThemeId).mockReturnValue(DEFAULT_THEME_BY_MODE.light);
    rerender(createElement(Hero));
    expect(sideFilter().filter).toBe('grayscale(1)');
  });
});

describe('website theme preview', () => {
  const selected = () => screen.getByRole('button', { pressed: true }).textContent;
  const label = (themeId: string) => `settings.theme.options.${themeId}.label`;

  beforeEach(() => drawSkin(FLAT_SKIN));

  it('opens on the current theme and follows it until the visitor picks another', () => {
    jest.mocked(useThemeId).mockReturnValue(DEFAULT_THEME_BY_MODE.dark);
    const { rerender } = render(createElement(Themes));
    expect(selected()).toBe(label(DEFAULT_THEME_BY_MODE.dark));

    jest.mocked(useThemeId).mockReturnValue(DEFAULT_THEME_BY_MODE.light);
    rerender(createElement(Themes));
    expect(selected()).toBe(label(DEFAULT_THEME_BY_MODE.light));

    fireEvent.click(screen.getByText(label(NEW_INSTALL_LOOK.themeId), { selector: 'button' }));
    rerender(createElement(Themes));
    expect(selected()).toBe(label(NEW_INSTALL_LOOK.themeId));
  });
});
