import { fireEvent, render, screen } from '@testing-library/react';

import { PrivacySettingsModal } from '@/components/modals/PrivacySettingsModal';
import { SettingsService } from '@/database/services/SettingsService';

let mockLockSupported = true;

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
jest.mock('lucide-react-native', () => ({ Bug: () => null }));
jest.mock('platework/src/components/IconBadge', () => ({ IconBadge: () => null }));
jest.mock('platework/src/components/SectionLabel', () => ({
  SectionLabel: ({ children }: { children: React.ReactNode }) => <h3>{children}</h3>,
}));
jest.mock('@/components/lock/AppLockSettings', () => ({
  AppLockSettings: () => <div data-testid="app-lock" />,
}));
jest.mock('@/utils/appLock', () => ({
  get isAppLockSupported() {
    return mockLockSupported;
  },
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ anonymousBugReport: true }) }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { setAnonymousBugReport: jest.fn(() => Promise.resolve()) },
}));

const save = SettingsService.setAnonymousBugReport as jest.Mock;

function renderModal() {
  return render(<PrivacySettingsModal visible onClose={jest.fn()} />);
}

describe('PrivacySettingsModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLockSupported = true;
  });

  it('shows the lock controls and the crash report switch on a phone', () => {
    renderModal();

    expect(screen.getByText('settings.privacySettings.title')).toBeTruthy();
    expect(screen.getByTestId('app-lock')).toBeTruthy();
    expect(screen.getByText('lock.settings.note')).toBeTruthy();

    const toggle = screen.getByText('settings.advancedSettings.anonymousBugReport');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });

  it('saves the crash report switch as soon as it is toggled', () => {
    renderModal();

    fireEvent.click(screen.getByText('settings.advancedSettings.anonymousBugReport'));

    expect(save).toHaveBeenCalledWith(false);
  });

  it('drops the lock controls and takes the shorter title where there is no lock', () => {
    mockLockSupported = false;
    renderModal();

    expect(screen.getByText('settings.privacySettings.titleWeb')).toBeTruthy();
    expect(screen.queryByTestId('app-lock')).toBeNull();
    expect(screen.queryByText('lock.settings.title')).toBeNull();
    expect(screen.getByText('settings.advancedSettings.anonymousBugReport')).toBeTruthy();
  });
});
