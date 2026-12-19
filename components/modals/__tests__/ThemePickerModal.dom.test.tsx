import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createInstance } from 'i18next';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Platform } from 'react-native';

import { ThemePickerModal } from '@/components/modals/ThemePickerModal';
import { useTheme } from '@/hooks/useTheme';
import settingsCopy from '@/lang/locales/en-us/settings.json';
import { THEMES } from '@/theme';
import { DEFAULT_THEME_BY_MODE } from '@/theme.registry';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
    onClose,
  }: {
    children: ReactNode;
    footer: ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <button onClick={onClose}>Back</button>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/components/modals/ThemePickerPreview', () => ({
  ThemePickerPreview: ({
    themeId,
    isPlated,
    hasBackground,
  }: {
    themeId: string;
    isPlated: boolean;
    hasBackground: boolean;
  }) => (
    <div
      data-testid="sample"
      data-theme={themeId}
      data-plated={String(isPlated)}
      data-pattern={String(hasBackground)}
    />
  ),
}));

const i18n = createInstance();
beforeAll(async () => {
  await i18n.init({ lng: 'en', resources: { en: { translation: settingsCopy } } });
});

const initial = { preference: 'kinetic-scope', plated: null, background: null } as const;

function setup(onApply = jest.fn().mockResolvedValue(undefined)) {
  jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-scope']);
  const onClose = jest.fn();
  render(
    <I18nextProvider i18n={i18n}>
      <ThemePickerModal initial={initial} onApply={onApply} onClose={onClose} />
    </I18nextProvider>
  );
  return { onApply, onClose };
}

function goNext() {
  fireEvent.click(screen.getByRole('button', { name: 'Next theme' }));
}

function flip(name: string) {
  fireEvent.click(screen.getByRole('switch', { name }));
}

function sample() {
  return screen.getByTestId('sample');
}

describe('live theme picker', () => {
  const originalPlatform = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalPlatform });
  });

  it('starts on the saved theme, then previews theme defaults and cancels without applying', () => {
    const { onApply, onClose } = setup();
    expect(sample().getAttribute('data-theme')).toBe('kinetic-scope');
    expect(sample().getAttribute('data-plated')).toBe('false');
    goNext();
    expect(sample().getAttribute('data-theme')).toBe('kinetic-retro');
    expect(sample().getAttribute('data-plated')).toBe('true');
    expect(sample().getAttribute('data-pattern')).toBe('true');
    flip('Background pattern');
    expect(sample().getAttribute('data-pattern')).toBe('false');
    expect(sample().getAttribute('data-plated')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onApply).not.toHaveBeenCalled();
  });

  it('carries edited overrides between previews and applies all choices together', async () => {
    const { onApply, onClose } = setup();
    flip('Plated style');
    goNext();
    flip('Background pattern');
    fireEvent.click(screen.getByRole('button', { name: 'Browse all themes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Retro Light' }));
    expect(sample().getAttribute('data-plated')).toBe('true');
    expect(sample().getAttribute('data-pattern')).toBe('false');
    expect(onApply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Use Retro Light' }));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith({
      preference: 'kinetic-retro-light',
      plated: true,
      background: false,
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('keeps unedited style options on automatic defaults and permits retries after a failed save', async () => {
    const { onApply, onClose } = setup(
      jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined)
    );
    goNext();
    fireEvent.click(screen.getByRole('button', { name: 'Use Retro Dark' }));
    await screen.findByRole('alert');
    expect(onClose).not.toHaveBeenCalled();
    expect(onApply).toHaveBeenCalledWith({
      preference: 'kinetic-retro',
      plated: null,
      background: null,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use Retro Dark' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it.each(['ios', 'android'])(
    'previews both system palettes on %s and applies the system preference',
    async (platform) => {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: platform });
      const { onApply, onClose } = setup();
      fireEvent.click(screen.getByRole('button', { name: 'Browse all themes' }));
      fireEvent.click(screen.getByRole('button', { name: 'System' }));
      expect(screen.getByText('Kinetic Light')).toBeTruthy();
      expect(screen.getByText('Kinetic Depth')).toBeTruthy();
      expect(
        screen.getAllByTestId('sample').map((node) => node.getAttribute('data-theme'))
      ).toEqual([DEFAULT_THEME_BY_MODE.light, DEFAULT_THEME_BY_MODE.dark]);
      flip('Plated style');
      expect(
        screen.getAllByTestId('sample').map((node) => node.getAttribute('data-plated'))
      ).toEqual(['true', 'true']);
      flip('Background pattern');
      expect(
        screen.getAllByTestId('sample').map((node) => node.getAttribute('data-pattern'))
      ).toEqual(['true', 'true']);
      fireEvent.click(screen.getByRole('button', { name: 'Use System' }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(onApply).toHaveBeenCalledWith({
        preference: 'system',
        plated: true,
        background: true,
      });
    }
  );

  it('shows one system sample on web', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Browse all themes' }));
    fireEvent.click(screen.getByRole('button', { name: 'System' }));
    expect(screen.getAllByTestId('sample')).toHaveLength(1);
  });
});
