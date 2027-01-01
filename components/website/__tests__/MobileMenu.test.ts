/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';

import { MobileMenu } from '@/components/website/WebsiteWrapper.web';

jest.mock('expo-router', () => ({ usePathname: () => '/blog/' }));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { resolvedLanguage: 'en-US', language: 'en-US', changeLanguage: jest.fn() },
  }),
}));
jest.mock('lucide-react-native', () => ({
  ArrowUpRight: () => null,
  BookOpen: () => null,
  Calculator: () => null,
  ChartNoAxesCombined: () => null,
  ChevronRight: () => null,
  CircleHelp: () => null,
  Code: () => null,
  Columns2: () => null,
  Gamepad2: () => null,
  LayoutGrid: () => null,
  Map: () => null,
  Wrench: () => null,
  Check: () => null,
  Download: () => null,
  Dumbbell: () => null,
  Globe: () => null,
  Languages: () => null,
  Menu: () => null,
  Monitor: () => null,
  Palette: () => null,
  SlidersHorizontal: () => null,
  X: () => null,
}));
jest.mock('@/components/website/StoreButtons', () => ({ StoreButtons: () => null }));
jest.mock('@/components/website/useWebsiteHref', () => ({
  useWebsiteHref: () => (path: string) => path,
}));
jest.mock('@/utils/websiteAnalytics', () => ({ resetAnalyticsConsent: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').darkTheme,
  useThemePreference: () => 'system',
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    set: jest.fn().mockResolvedValue(undefined),
    setTheme: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('@/utils/themeMirror', () => ({
  setMirroredThemeBackground: jest.fn(),
  setMirroredThemePlated: jest.fn(),
  setMirroredThemePreference: jest.fn(),
}));

const matchMediaStub = () => ({
  matches: false,
  media: '',
  onchange: null,
  addListener: jest.fn(),
  removeListener: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  dispatchEvent: jest.fn(),
});

beforeEach(() => {
  window.matchMedia = jest.fn().mockImplementation(matchMediaStub);
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 44,
    bottom: 44,
    width: 44,
    height: 44,
    toJSON: () => ({}),
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  window.localStorage.clear();
});

const menuButton = () => screen.getByRole('button', { name: 'openMenu' });

const openPanel = () => {
  render(createElement(MobileMenu));
  fireEvent.click(menuButton());
  return document.getElementById('website-mobile-menu');
};

describe('mobile menu', () => {
  it('uses full-width touch rows instead of inline site-link styling and marks the active page', () => {
    openPanel();
    const nav = screen.getByRole('navigation', { name: 'menu' });
    const links = Array.from(nav.querySelectorAll('a'));
    expect(links).toHaveLength(11);
    for (const link of links) {
      expect(link.classList.contains('site-link')).toBe(false);
      expect(link.classList.contains('min-h-12')).toBe(true);
      expect(link.classList.contains('w-full')).toBe(true);
    }
    expect(screen.getByRole('link', { name: 'blog' }).getAttribute('aria-current')).toBe('page');
    expect(nav.querySelectorAll('[aria-current]')).toHaveLength(1);
    const preferences = screen.getByRole('button', { name: /preferences.*English/ });
    expect(preferences.classList.contains('min-h-12')).toBe(true);
    expect(preferences.classList.contains('site-link')).toBe(false);
  });

  it('does not move focus when rendered', () => {
    render(createElement(MobileMenu));
    expect(document.activeElement).toBe(document.body);
  });

  it('opens the panel and focuses it, then Escape closes it and returns focus to the menu button', () => {
    const panel = openPanel();
    expect(panel).not.toBeNull();
    expect(document.activeElement).toBe(panel);

    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(document.getElementById('website-mobile-menu')).toBeNull();
    expect(document.activeElement).toBe(menuButton());
  });

  it('opens preferences from the panel, focuses the language tab, and Escape returns focus to the menu button', () => {
    openPanel();
    fireEvent.click(screen.getByRole('button', { name: /preferences.*English/ }));

    expect(document.getElementById('website-mobile-menu')).toBeNull();
    const dialogs = screen.getAllByRole('dialog');
    expect(dialogs).toHaveLength(1);
    const languageTab = screen.getByRole('tab', { name: 'website.navigation.language' });
    expect(document.activeElement).toBe(languageTab);

    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(menuButton());
  });

  it('closes the preferences dialog and opens the panel when the menu button is pressed while preferences is open', () => {
    openPanel();
    fireEvent.click(screen.getByRole('button', { name: /preferences.*English/ }));
    expect(screen.getByRole('dialog')).toBeTruthy();

    fireEvent.click(menuButton());

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.getElementById('website-mobile-menu')).not.toBeNull();
  });

  it('renders no separate preferences trigger while the menu is closed', () => {
    render(createElement(MobileMenu));
    expect(screen.queryByRole('button', { name: 'website.navigation.preferences' })).toBeNull();
  });
});
