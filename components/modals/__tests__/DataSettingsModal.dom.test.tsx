/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as LocalAuthentication from 'expo-local-authentication';
import type { ReactNode } from 'react';

import { DataSettingsModal } from '@/components/modals/DataSettingsModal';
import type { AppLockScope } from '@/constants/settings';
import { authenticateForDangerousAction } from '@/utils/dangerousActionAuth';
import { exportDatabase, importDatabase } from '@/utils/file';

const mockUnlock = jest.fn<Promise<boolean>, []>();
let mockLockedScopes = new Set<AppLockScope>();

const mockShowSnackbar = jest.fn();
const mockAskToContinue = jest.fn(async () => true);
const mockHandleChange = jest.fn();
const mockFlushAllPendingChanges = jest.fn(async () => undefined);

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('expo-local-authentication', () => ({
  SecurityLevel: {
    NONE: 0,
    SECRET: 1,
    BIOMETRIC_WEAK: 2,
    BIOMETRIC_STRONG: 3,
  },
  getEnrolledLevelAsync: jest.fn(),
  authenticateAsync: jest.fn(),
  hasHardwareAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
}));

jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));

jest.mock('@/components/modals/RestoreConfirmationModal', () => ({
  RestoreConfirmationModal: ({
    visible,
    onConfirm,
  }: {
    visible: boolean;
    onConfirm: (askToContinue: () => Promise<boolean>) => void;
  }) =>
    visible ? (
      <button
        type="button"
        data-testid="restore-confirmation"
        onClick={() => onConfirm(mockAskToContinue)}
      >
        restore
      </button>
    ) : null,
}));

jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy({}, { get: () => icon });
});

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    iconSize: { lg: 20, xl: 24 },
    size: { 10: 40 },
    borderRadius: { sm: 4, md: 8 },
    spacing: { gap: { sm: 4, md: 8 }, padding: { md: 12 } },
    typography: { fontSize: { xs: 12, sm: 14 } },
    colors: {
      accent: { primary: '#000' },
      status: { error: '#f00' },
      tint: { error10: '#fdd', error20: '#fcc' },
      text: { tertiary: '#888' },
    },
  }),
}));

jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({
    isLocked: (scope: AppLockScope) => mockLockedScopes.has(scope),
    unlock: mockUnlock,
  }),
}));

jest.mock('@/hooks/useDebouncedSettings', () => ({
  useDebouncedSettings: () => ({
    requireExportEncryption: false,
    advancedDataManagement: false,
    flushAllPendingChanges: mockFlushAllPendingChanges,
    handleChange: mockHandleChange,
  }),
}));

jest.mock('@/hooks/useKeepScreenAwake', () => ({
  useKeepScreenAwake: () => undefined,
}));

jest.mock('@/hooks/useSubModalVisibility', () => {
  const { useState } = jest.requireActual<typeof import('react')>('react');
  return {
    useSubModalVisibility: () => useState(false),
    useSubModalState: <T,>(_visible: boolean, initial: T) => useState(initial),
  };
});

jest.mock('@/services/storageUsage', () => ({
  isStorageUsageSupported: () => false,
}));

jest.mock('@/utils/clearAppData', () => ({ clearAllAppData: jest.fn() }));
jest.mock('@/utils/dangerousActionAuth', () => ({
  authenticateForDangerousAction: jest.fn(async () => true),
}));
jest.mock('@/utils/file', () => ({
  exportDatabase: jest.fn(async () => undefined),
  importDatabase: jest.fn(async () => undefined),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({ inBackground: jest.fn() }));

jest.mock('@/components/cards/LegalLinksCard', () => ({ LegalLinksCard: () => null }));
jest.mock('platework/src/components/SettingsCard', () => ({
  SettingsCard: ({ title, onPress }: { title: string; onPress?: () => void }) => (
    <button type="button" onClick={onPress}>
      {title}
    </button>
  ),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  useSkinInk: () => '#f00',
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/CheckRadioBox', () => ({ CheckRadioBox: () => null }));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/SectionLabel', () => ({
  SectionLabel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/TextInput', () => ({ TextInput: () => null }));
jest.mock('platework/src/components/ToggleInput', () => ({
  ToggleInput: ({
    items,
  }: {
    items: { key: string; label: string; value: boolean; onValueChange: (val: boolean) => void }[];
  }) => (
    <div>
      {items.map((item) => (
        <button key={item.key} type="button" onClick={() => item.onValueChange(!item.value)}>
          {item.label}
        </button>
      ))}
    </div>
  ),
}));

jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children: ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/components/modals/CenteredModal', () => ({
  CenteredModal: ({
    visible,
    title,
    subtitle,
    footer,
    children,
  }: {
    visible: boolean;
    title: string;
    subtitle?: ReactNode;
    footer?: ReactNode;
    children?: ReactNode;
  }) =>
    visible ? (
      <div data-testid={`centered-${title}`}>
        {subtitle}
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    title,
    onConfirm,
  }: {
    visible: boolean;
    title: string;
    onConfirm: () => void;
  }) =>
    visible ? (
      <div data-testid={`confirm-${title}`}>
        <button type="button" onClick={onConfirm}>
          confirm-modal-action
        </button>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/LocalBackupsModal', () => ({
  LocalBackupsModal: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="local-backups-modal" /> : null,
}));
jest.mock('@/components/modals/OpticalTransferModal', () => ({
  OpticalTransferModal: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="optical-transfer-modal" /> : null,
}));
jest.mock('@/components/modals/StorageUsageModal', () => ({ StorageUsageModal: () => null }));
jest.mock('@/components/modals/WorkoutImportModal', () => ({ WorkoutImportModal: () => null }));
jest.mock('@/components/modals/BleWorkoutDataModal', () => ({ BleWorkoutDataModal: () => null }));
jest.mock('@/components/modals/dataLogModals', () => new Proxy({}, { get: () => () => null }));

describe('DataSettingsModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLockedScopes = new Set();
    mockUnlock.mockResolvedValue(false);
  });

  it('gates full DB export behind unlock when any protected area is locked', async () => {
    mockLockedScopes = new Set(['nutrition']);
    render(<DataSettingsModal visible onClose={jest.fn()} />);

    fireEvent.click(screen.getByText('settings.advancedSettings.exportFitnessData'));
    const exportDialog = screen.getByTestId('centered-settings.advancedSettings.confirmExport');
    const confirmBtn = exportDialog.querySelectorAll('button')[1];

    fireEvent.click(confirmBtn);
    await waitFor(() => expect(mockUnlock).toHaveBeenCalledTimes(1));
    expect(exportDatabase).not.toHaveBeenCalled();

    mockUnlock.mockResolvedValueOnce(true);
    fireEvent.click(confirmBtn);
    await waitFor(() => expect(exportDatabase).toHaveBeenCalledTimes(1));
  });

  it('claims a restore only when a file was chosen', async () => {
    jest.mocked(importDatabase).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(<DataSettingsModal visible onClose={jest.fn()} />);

    fireEvent.click(screen.getByText('settings.advancedSettings.importFitnessData'));
    fireEvent.click(screen.getByTestId('restore-confirmation'));
    await waitFor(() => expect(importDatabase).toHaveBeenCalledTimes(1));
    expect(importDatabase).toHaveBeenCalledWith({
      decryptionPhrase: undefined,
      askToContinue: mockAskToContinue,
    });
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('restore-confirmation'));
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'success',
        'settings.advancedSettings.restoreConfirm.success'
      )
    );
    expect(authenticateForDangerousAction).not.toHaveBeenCalled();
  });

  it('warns that local photos are excluded from the export', () => {
    render(<DataSettingsModal visible onClose={jest.fn()} />);

    fireEvent.click(screen.getByText('settings.advancedSettings.exportFitnessData'));

    expect(
      screen.getByTestId('centered-settings.advancedSettings.confirmExport').textContent
    ).toContain('settings.advancedSettings.exportPhotosNotIncluded');
  });

  it('gates local backups and optical transfer behind unlock when a protected area is locked', async () => {
    mockLockedScopes = new Set(['cycle']);
    render(<DataSettingsModal visible onClose={jest.fn()} />);

    fireEvent.click(screen.getByText('settings.advancedSettings.manageLocalBackups'));
    await waitFor(() => expect(mockUnlock).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('local-backups-modal')).toBeNull();

    fireEvent.click(screen.getByText('settings.advancedSettings.opticalTransfer'));
    await waitFor(() => expect(mockUnlock).toHaveBeenCalledTimes(2));
    expect(screen.queryByTestId('optical-transfer-modal')).toBeNull();

    mockUnlock.mockResolvedValueOnce(true);
    fireEvent.click(screen.getByText('settings.advancedSettings.manageLocalBackups'));
    await waitFor(() => expect(screen.queryByTestId('local-backups-modal')).not.toBeNull());

    mockUnlock.mockResolvedValueOnce(true);
    fireEvent.click(screen.getByText('settings.advancedSettings.opticalTransfer'));
    await waitFor(() => expect(screen.queryByTestId('optical-transfer-modal')).not.toBeNull());
  });

  it('requires device authentication on PIN-only devices before enabling advancedDataManagement', async () => {
    const authMock = LocalAuthentication as jest.Mocked<typeof LocalAuthentication>;
    authMock.getEnrolledLevelAsync.mockResolvedValue(LocalAuthentication.SecurityLevel.SECRET);
    authMock.authenticateAsync.mockResolvedValue({ success: false, error: 'user_cancel' });

    render(<DataSettingsModal visible onClose={jest.fn()} />);

    fireEvent.click(screen.getByText('settings.advancedSettings.enableAdvancedDataManagement'));
    const confirmModal = screen.getByTestId(
      'confirm-settings.advancedSettings.enableAdvancedDataManagementConfirmTitle'
    );
    const confirmBtn = confirmModal.querySelector('button')!;

    fireEvent.click(confirmBtn);
    await waitFor(() => expect(authMock.authenticateAsync).toHaveBeenCalledTimes(1));
    expect(mockHandleChange).not.toHaveBeenCalled();

    authMock.authenticateAsync.mockResolvedValueOnce({ success: true });
    fireEvent.click(screen.getByText('settings.advancedSettings.enableAdvancedDataManagement'));
    fireEvent.click(
      screen
        .getByTestId('confirm-settings.advancedSettings.enableAdvancedDataManagementConfirmTitle')
        .querySelector('button')!
    );
    await waitFor(() =>
      expect(mockHandleChange).toHaveBeenCalledWith('advancedDataManagement', true)
    );
  });
});
