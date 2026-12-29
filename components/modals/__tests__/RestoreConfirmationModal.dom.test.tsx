/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { type ComponentProps, useState } from 'react';

import { RestoreConfirmationModal } from '@/components/modals/RestoreConfirmationModal';
import { authenticateForDangerousAction } from '@/utils/dangerousActionAuth';

jest.mock('@/utils/dangerousActionAuth', () => ({ authenticateForDangerousAction: jest.fn() }));
jest.mock('@/utils/feedbackHaptics');
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('platework/src/hooks/useScrollFade', () => ({
  useScrollFade: () => ({ scrollProps: {}, FadeIndicator: null, scrollRef: { current: null } }),
}));
jest.mock('@/utils/webPhoneFrame', () => ({ useWebModalLayerStyle: () => ({}) }));
jest.mock('react-native-keyboard-controller', () => ({ useKeyboardState: () => 0 }));
jest.mock('@/components/theme/Modal', () => ({
  Modal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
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
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({
    value,
    onChangeText,
  }: {
    value: string;
    onChangeText: (value: string) => void;
  }) => (
    <input
      data-testid="passphrase"
      value={value}
      onChange={(event) => onChangeText(event.target.value)}
    />
  ),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

const KEY = 'settings.advancedSettings.restoreConfirm';
const onPassphrase = jest.fn();

function Harness({
  onConfirm,
  onClose,
  ...props
}: Pick<
  ComponentProps<typeof RestoreConfirmationModal>,
  'onConfirm' | 'onClose' | 'replacesData'
>) {
  const [passphrase, setPassphrase] = useState('');

  return (
    <RestoreConfirmationModal
      visible
      onClose={onClose}
      onConfirm={onConfirm}
      passphrase={passphrase}
      onPassphraseChange={(value) => {
        onPassphrase(value);
        setPassphrase(value);
      }}
      {...props}
    />
  );
}

describe('RestoreConfirmationModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does nothing and stays open when authentication is refused', async () => {
    jest.mocked(authenticateForDangerousAction).mockResolvedValue(false);
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    render(<Harness onConfirm={onConfirm} onClose={onClose} />);

    expect(screen.getByText(`${KEY}.warning`)).toBeTruthy();
    fireEvent.click(screen.getByText(`${KEY}.confirm`));
    await waitFor(() => expect(screen.getByText(`${KEY}.confirm`)).toBeTruthy());

    expect(authenticateForDangerousAction).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('confirms after authentication, then closes and clears the passphrase', async () => {
    jest.mocked(authenticateForDangerousAction).mockResolvedValue(true);
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    render(<Harness onConfirm={onConfirm} onClose={onClose} />);

    fireEvent.change(screen.getByTestId('passphrase'), { target: { value: 'secret' } });
    expect(onPassphrase).toHaveBeenLastCalledWith('secret');

    fireEvent.click(screen.getByText(`${KEY}.confirm`));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onPassphrase).toHaveBeenLastCalledWith('');
  });

  it('stays open when the restore asks to be retried', async () => {
    jest.mocked(authenticateForDangerousAction).mockResolvedValue(true);
    const onConfirm = jest.fn(async () => false);
    const onClose = jest.fn();
    render(<Harness onConfirm={onConfirm} onClose={onClose} />);

    fireEvent.click(screen.getByText(`${KEY}.confirm`));
    await waitFor(() => expect(screen.getByText(`${KEY}.confirm`)).toBeTruthy());

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks for no authentication and shows no warning when nothing is replaced', async () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    render(<Harness onConfirm={onConfirm} onClose={onClose} replacesData={false} />);

    expect(screen.queryByText(`${KEY}.warning`)).toBeNull();
    fireEvent.click(screen.getByText('common.confirm'));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));

    expect(authenticateForDangerousAction).not.toHaveBeenCalled();
  });

  it.each([
    'components/modals/DataSettingsModal.tsx',
    'components/modals/LocalBackupsModal.tsx',
    'components/modals/OpticalReceiveModal.tsx',
    'app/app/onboarding/landing.tsx',
  ])('is the restore confirmation of %s', (file) => {
    const source = readFileSync(join(__dirname, '..', '..', '..', file), 'utf8');

    expect(source).toContain('<RestoreConfirmationModal');
  });
});
