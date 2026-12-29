import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import { SetupFlow } from '@/components/devices/SetupFlow';
import { BleDeviceService } from '@/database/services/BleDeviceService';
import { sensorLink } from '@/services/devices/sensorLink';
import {
  createSimulatedTransport,
  SIMULATED_SENSOR_ID,
  type SimulationScenario,
} from '@/services/devices/simulatedTransport';
import { setSensorTransport } from '@/services/devices/transport';

jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => {
  const theme = {
    skin: require('platework/src/theme/skin').resolveSkin(
      { isPlated: false, hasBackground: false, backgroundStrength: 0 },
      { card: '', ink: '', inkSecondary: '' }
    ),
    colors: {
      text: { primary: '#fff', secondary: '#aaa', tertiary: '#777' },
      accent: { primary: '#0f0', onAccent: '#000' },
      status: { success: '#0f0', warning: '#ff0', error: '#f00' },
      background: { primary: '#000', card: '#111' },
    },
    iconSize: { xs: 12, sm: 16, md: 20, lg: 24 },
  };
  return { useTheme: () => theme };
});
jest.mock('expo-router', () => {
  const router = { back: jest.fn(), push: jest.fn(), replace: jest.fn() };
  return { useRouter: () => router, useIsFocused: () => true };
});
jest.mock('@/hooks/useIsAppActive', () => ({ useIsAppActive: () => true }));
jest.mock('@/hooks/useSavedDevices', () => ({
  useSavedDevices: () => ({ devices: [], isLoading: false }),
}));
jest.mock('@/database/services/BleDeviceService', () => ({
  BleDeviceService: {
    save: jest.fn(),
    replaceDeviceId: jest.fn(),
    forget: jest.fn(),
    markUsed: jest.fn(async () => undefined),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));
jest.mock('@/utils/sentry', () => ({ reportMessage: jest.fn() }));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    disabled,
    onPress,
    testID,
    accessibilityLabel,
  }: {
    label: string;
    disabled?: boolean;
    onPress: () => void;
    testID?: string;
    accessibilityLabel?: string;
  }) => (
    <button
      type="button"
      data-testid={testID}
      aria-label={accessibilityLabel}
      disabled={disabled}
      onClick={onPress}
    >
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
  }) => (
    <label>
      {label}
      <input value={value} onChange={(event) => onChangeText(event.target.value)} />
    </label>
  ),
}));

const save = BleDeviceService.save as jest.Mock;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

function startWith(scenario: SimulationScenario) {
  setSensorTransport(createSimulatedTransport(scenario));
  render(<SetupFlow />);
}

async function continueToSearch() {
  fireEvent.click(screen.getByTestId('device-setup-continue'));
  await flush();
  await advance(600);
}

async function pickSensor(name: string) {
  fireEvent.click(screen.getByTestId(`device-setup-connect-${name}`));
  await flush();
}

async function waitForConfirmEnabled() {
  for (let index = 0; index < 40; index += 1) {
    const confirm = screen.queryByTestId('device-setup-confirm');
    if (confirm && !confirm.hasAttribute('disabled')) {
      return;
    }
    await advance(250);
  }
}

describe('SetupFlow with the simulated sensor', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    save.mockReset();
    save.mockImplementation(async (identity: { id: string; name: string }) => ({
      id: 'record-1',
      deviceId: identity.id,
      name: identity.name,
      nickname: undefined,
      rename: jest.fn(),
    }));
  });

  afterEach(() => {
    cleanup();
    sensorLink.reset();
    setSensorTransport(null);
    jest.setSystemTime(Date.now() + 120_000);
    jest.useRealTimers();
  });

  it('saves the sensor only after the tilt check is confirmed', async () => {
    startWith('normal');
    await continueToSearch();
    await pickSensor('WT901BLE68');
    await waitForConfirmEnabled();

    expect(screen.getByText('devices.setup.tiltTitle')).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByTestId('device-setup-confirm').hasAttribute('disabled')).toBe(false);
    expect(save).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('device-setup-confirm'));
    await flush();

    expect(save).toHaveBeenCalledWith({ id: SIMULATED_SENSOR_ID, name: 'WT901BLE68' });
    expect(await screen.findByText('devices.setup.doneTitle')).toBeTruthy();
    expect(screen.getByTestId('device-setup-done')).toBeTruthy();
  });

  it('keeps the confirm button disabled until the sensor has moved', async () => {
    startWith('normal');
    await continueToSearch();
    await pickSensor('WT901BLE68');
    await advance(1000);

    expect(screen.getByText('devices.setup.tiltWaiting')).toBeTruthy();
    expect(screen.getByTestId('device-setup-confirm').hasAttribute('disabled')).toBe(true);
  });

  it('lists both sensors when two are in range', async () => {
    startWith('twoSensors');
    await continueToSearch();

    expect(screen.getByTestId('device-setup-connect-WT901BLE68')).toBeTruthy();
    expect(screen.getByTestId('device-setup-connect-WT901BLE12')).toBeTruthy();
  });

  it('reports that no sensor was found after the scan ends and offers Search again', async () => {
    startWith('none');
    await continueToSearch();
    await advance(15_000);

    expect(screen.getByText('devices.setup.noneTitle')).toBeTruthy();
    expect(screen.getByText('devices.setup.searchAgain')).toBeTruthy();
    expect(screen.queryByTestId('device-setup-connect-WT901BLE68')).toBeNull();
  });

  it('shows the access step and then the blocked step after access is refused', async () => {
    startWith('accessDenied');
    fireEvent.click(screen.getByTestId('device-setup-continue'));
    await flush();

    expect(screen.getByTestId('device-setup-allow')).toBeTruthy();
    expect(screen.getByText('devices.access.allow')).toBeTruthy();

    fireEvent.click(screen.getByTestId('device-setup-allow'));
    await flush();

    expect(screen.getByText('devices.access.blockedTitle')).toBeTruthy();
    expect(screen.getByText('devices.access.openSettings')).toBeTruthy();
  });

  it('shows the failed step with Try again when the connection fails', async () => {
    startWith('connectFails');
    await continueToSearch();
    await pickSensor('WT901BLE68');
    await advance(1000);

    expect(screen.getByText('devices.setup.failedTitle')).toBeTruthy();
    expect(screen.getByText('devices.setup.tryAgain')).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  it('releases the sensor link when the flow unmounts', async () => {
    startWith('normal');
    await continueToSearch();
    await pickSensor('WT901BLE68');
    await waitForConfirmEnabled();
    expect(sensorLink.getSnapshot().phase).not.toBe('idle');

    cleanup();

    expect(sensorLink.getSnapshot().phase).toBe('idle');
  });
});
