/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { OwnKeyProviderSection } from '@/components/settings/OwnKeyProviderSection';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { refreshAiModelList } from '@/services/aiModelList';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: jest.fn(),
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: jest.fn(),
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn() },
}));

jest.mock('@/services/aiModelList', () => ({
  refreshAiModelList: jest.fn(),
}));

jest.mock('@/utils/inBackground', () => ({
  inBackground: (promise: Promise<unknown>) => {
    void promise;
  },
}));

jest.mock('@/utils/aiKeyTest', () => ({
  testApiKey: jest.fn(),
}));

jest.mock('lucide-react-native', () => ({
  Bot: () => null,
  ChevronDown: () => null,
}));

jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('platework/src/components/ToggleInput', () => ({
  ToggleInput: ({
    items,
  }: {
    items: { key: string; label: string; value: boolean; onValueChange: (v: boolean) => void }[];
  }) => (
    <div>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          data-testid={`toggle-${item.key}`}
          data-value={String(item.value)}
          onClick={() => item.onValueChange(!item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  ),
}));

jest.mock('platework/src/components/SecretInput', () => ({
  SecretInput: ({
    label,
    value,
    onChangeText,
  }: {
    label: string;
    value: string;
    onChangeText: (v: string) => void;
  }) => (
    <input
      aria-label={label}
      data-testid="secret-input"
      value={value}
      onChange={(e) => onChangeText(e.target.value)}
    />
  ),
}));

jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" onClick={onPress} disabled={disabled}>
      {label}
    </button>
  ),
}));

jest.mock('platework/src/components/IconBadge', () => ({
  IconBadge: () => null,
}));

jest.mock('platework/src/components/ChevronIndicator', () => ({
  ChevronIndicator: () => null,
}));

const mockUseSettings = useSettings as jest.Mock;
const mockUseTheme = useTheme as jest.Mock;
const mockSet = SettingsService.set as jest.Mock;
const mockRefresh = refreshAiModelList as jest.Mock;

const SAVED_KEY = 'sk-saved';

const theme = {
  colors: {
    accent: { primary: '#000' },
    background: { card: '#fff' },
    border: { light: '#eee' },
    status: { info: '#00f', indigo: '#33f', success: '#0f0', error: '#f00' },
    tint: { info10: '#eff', indigo10: '#eef' },
    text: { tertiary: '#888', primary: '#000' },
  },
  borderRadius: { lg: 8 },
  borderWidth: { thin: 1 },
  iconSize: { md: 20, lg: 24 },
  spacing: { padding: { base: 16, xsHalf: 2, sm: 8, xs: 4 } },
  typography: { fontSize: { xs: 12 } },
};

function renderSection(overrides: Partial<{ enabled: boolean }> = {}) {
  const onToggle = jest.fn();
  const requestConsent = jest.fn().mockResolvedValue(undefined);
  const onOpenModelMenu = jest.fn();
  render(
    <OwnKeyProviderSection
      provider="openai"
      enabled={overrides.enabled ?? true}
      onToggle={onToggle}
      requestConsent={requestConsent}
      onOpenModelMenu={onOpenModelMenu}
    />
  );
  return { onToggle, requestConsent };
}

function typeKey(value: string) {
  fireEvent.change(screen.getByTestId('secret-input'), { target: { value } });
}

describe('OwnKeyProviderSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseTheme.mockReturnValue(theme);
    mockUseSettings.mockReturnValue({
      openAiApiKey: SAVED_KEY,
      openAiModel: 'gpt-test',
    });
    mockSet.mockResolvedValue(undefined);
    mockRefresh.mockResolvedValue(undefined);
  });

  describe('enable toggle', () => {
    it('asks for consent first and enables only when the consent action runs', async () => {
      const { onToggle, requestConsent } = renderSection({ enabled: false });

      fireEvent.click(screen.getByTestId('toggle-enable-openai'));

      expect(requestConsent).toHaveBeenCalledTimes(1);
      expect(requestConsent).toHaveBeenCalledWith('openai', expect.any(Function));
      expect(onToggle).not.toHaveBeenCalled();

      const onConfirm = requestConsent.mock.calls[0][1] as () => void;
      onConfirm();

      expect(onToggle).toHaveBeenCalledTimes(1);
      expect(onToggle).toHaveBeenCalledWith(true);
    });

    it('turns off without asking for consent', () => {
      const { onToggle, requestConsent } = renderSection({ enabled: true });

      fireEvent.click(screen.getByTestId('toggle-enable-openai'));

      expect(onToggle).toHaveBeenCalledWith(false);
      expect(requestConsent).not.toHaveBeenCalled();
    });
  });

  describe('save button', () => {
    it('is disabled and reads saved while the typed key equals the saved one', () => {
      renderSection();

      const saved = screen.getByRole('button', { name: 'settings.aiSettings.saved' });
      expect((saved as HTMLButtonElement).disabled).toBe(true);
    });

    it('asks for consent before storing a changed key, then stores it and refreshes the model list', async () => {
      const { requestConsent } = renderSection();

      typeKey('sk-new');
      fireEvent.click(screen.getByRole('button', { name: 'settings.aiSettings.save' }));

      expect(requestConsent).toHaveBeenCalledWith('openai', expect.any(Function));
      expect(mockSet).not.toHaveBeenCalled();
      expect(mockRefresh).not.toHaveBeenCalled();

      const onConfirm = requestConsent.mock.calls[0][1] as () => void;
      onConfirm();

      expect(mockSet).toHaveBeenCalledWith(SETTINGS.openAiApiKey, 'sk-new');
      await waitFor(() => expect(mockRefresh).toHaveBeenCalledWith({ force: true }));
      expect(mockSet.mock.invocationCallOrder[0]).toBeLessThan(
        mockRefresh.mock.invocationCallOrder[0]
      );
    });

    it('clears the stored key at once without asking for consent when the field is emptied', () => {
      const { requestConsent } = renderSection();

      typeKey('');
      fireEvent.click(screen.getByRole('button', { name: 'settings.aiSettings.save' }));

      expect(requestConsent).not.toHaveBeenCalled();
      expect(mockSet).toHaveBeenCalledWith(SETTINGS.openAiApiKey, '');
    });
  });
});
