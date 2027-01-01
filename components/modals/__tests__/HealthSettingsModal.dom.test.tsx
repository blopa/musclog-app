import { render, screen } from '@testing-library/react';
import { Platform } from 'react-native';

import { HealthSettingsModal } from '@/components/modals/HealthSettingsModal';

let mockConnected = false;

jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    children,
  }: {
    visible: boolean;
    title: string;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <h2>{title}</h2>
        {children}
      </div>
    ) : null,
}));
jest.mock('platework/src/components/ToggleInput', () => ({
  ToggleInput: ({
    items,
  }: {
    items: {
      key: string;
      label: string;
      value: boolean;
      onValueChange: (value: boolean) => void;
    }[];
  }) =>
    items.map((item) => (
      <button
        key={item.key}
        aria-pressed={item.value}
        onClick={() => item.onValueChange(!item.value)}
      >
        {item.label}
      </button>
    )),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  const i18n = { language: 'en-US' };

  return {
    initReactI18next: { type: '3rdParty', init: () => undefined },
    useTranslation: () => ({ t, i18n }),
  };
});
jest.mock('lucide-react-native', () => ({ Heart: () => null }));
jest.mock('@/components/settings/HealthSyncPanel', () => ({
  HealthSyncPanel: () => <div data-testid="sync-panel" />,
}));
jest.mock('@/hooks/useDebouncedSettings', () => ({
  useDebouncedSettings: () => ({
    connectHealthData: mockConnected,
    readHealthData: false,
    writeHealthData: false,
    flushAllPendingChanges: () => Promise.resolve(),
    handleChange: jest.fn(),
  }),
}));

function setPlatform(os: 'android' | 'web') {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
}

function renderModal() {
  return render(<HealthSettingsModal visible onClose={jest.fn()} />);
}

describe('HealthSettingsModal', () => {
  beforeEach(() => {
    setPlatform('android');
    mockConnected = false;
  });

  it('shows only the connect switch until health data is connected', () => {
    renderModal();

    expect(screen.getByText('settings.basicSettings.healthSync.appAndroid')).toBeTruthy();
    expect(screen.getByText('settings.basicSettings.connectHealthData')).toBeTruthy();
    expect(screen.queryByText('settings.basicSettings.readHealthData')).toBeNull();
    expect(screen.queryByText('settings.basicSettings.writeHealthData')).toBeNull();
    expect(screen.queryByTestId('sync-panel')).toBeNull();
  });

  it('adds the read and write switches and the sync panel once connected', () => {
    mockConnected = true;
    renderModal();

    expect(screen.getByText('settings.basicSettings.readHealthData')).toBeTruthy();
    expect(screen.getByText('settings.basicSettings.writeHealthData')).toBeTruthy();
    expect(screen.getByTestId('sync-panel')).toBeTruthy();
  });

  it('has no sync panel on the web', () => {
    setPlatform('web');
    mockConnected = true;
    renderModal();

    expect(screen.getByText('settings.basicSettings.readHealthData')).toBeTruthy();
    expect(screen.queryByTestId('sync-panel')).toBeNull();
  });
});
