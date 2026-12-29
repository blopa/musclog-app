import { fireEvent, render, screen } from '@testing-library/react';

import { SessionSensorBar } from '@/components/devices/SessionSensorBar';
import type BleDevice from '@/database/models/BleDevice';
import type { DeviceStatus } from '@/utils/devices/linkMachine';

jest.mock('react-i18next', () => {
  const value = {
    t: (key: string, values?: { first: string; second: string }) =>
      key === 'common.joinDot' && values ? `${values.first} · ${values.second}` : key,
    i18n: { language: 'en-US' },
  };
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
    spacing: {},
  };
  return { useTheme: () => theme };
});
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    disabled,
    onPress,
    testID,
  }: {
    label: string;
    disabled?: boolean;
    onPress: () => void;
    testID?: string;
  }) => (
    <button
      type="button"
      data-testid={testID}
      disabled={disabled}
      aria-disabled={disabled ? 'true' : undefined}
      onClick={onPress}
    >
      {label}
    </button>
  ),
}));
jest.mock('@/hooks/useClock', () => ({ useClock: () => 0 }));
jest.mock('@/hooks/useStatusAnnouncement', () => ({ useStatusAnnouncement: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/services/devices/sensorActions', () => ({
  canTurnOnBluetooth: jest.fn(() => true),
  connectSensor: jest.fn(async () => undefined),
  turnOnBluetooth: jest.fn(async () => undefined),
}));

const device = { deviceId: 'x', name: 'WT901BLE68', nickname: undefined } as unknown as BleDevice;

type Case = {
  status: DeviceStatus;
  label: string;
  action: string | null;
  live: boolean;
};

const CASES: Case[] = [
  {
    status: 'ready',
    label: 'devices.sensorName · devices.status.ready',
    action: 'record',
    live: true,
  },
  { status: 'connecting', label: 'devices.session.connecting', action: null, live: false },
  { status: 'preparing', label: 'devices.session.connecting', action: null, live: false },
  { status: 'reconnecting', label: 'devices.status.reconnecting', action: null, live: true },
  { status: 'notFound', label: 'devices.session.notFoundTitle', action: 'retry', live: true },
  {
    status: 'couldNotConnect',
    label: 'devices.sensorName · devices.status.couldNotConnect',
    action: 'retry',
    live: false,
  },
  {
    status: 'off',
    label: 'devices.sensorName · devices.status.off',
    action: 'connect',
    live: false,
  },
  {
    status: 'notConnected',
    label: 'devices.sensorName · devices.status.notConnected',
    action: 'connect',
    live: false,
  },
  { status: 'bluetoothOff', label: 'devices.status.bluetoothOff', action: 'turn-on', live: true },
  {
    status: 'needsAccess',
    label: 'devices.status.needsAccess',
    action: 'open-settings',
    live: false,
  },
];

const ACTION_IDS = ['record', 'stop', 'retry', 'connect', 'turn-on', 'open-settings'];

function renderBar(overrides: Partial<Parameters<typeof SessionSensorBar>[0]> = {}) {
  const props = {
    device,
    status: 'ready' as DeviceStatus,
    isRecording: false,
    recordingStartedAt: null,
    canRecord: true,
    onRecord: jest.fn(),
    onStop: jest.fn(),
    onOpenPanel: jest.fn(),
    ...overrides,
  };
  render(<SessionSensorBar {...props} />);
  return props;
}

function actionIds(): string[] {
  return ACTION_IDS.filter((id) => screen.queryByTestId(`session-sensor-${id}`) !== null);
}

describe('SessionSensorBar status copy and actions', () => {
  it.each(CASES)('shows $status with its label and action', ({ status, label, action, live }) => {
    renderBar({ status });

    expect(screen.getByText(label)).toBeTruthy();
    expect(actionIds()).toEqual(action ? [action] : []);
    const liveRegion = screen.getByText(label).getAttribute('aria-live');
    expect(liveRegion === 'polite').toBe(live);
  });

  it('shows the recording label with Stop and no polite live region while recording', () => {
    renderBar({ isRecording: true, status: 'ready' });

    expect(screen.getByText('devices.session.recording')).toBeTruthy();
    expect(actionIds()).toEqual(['stop']);
    expect(screen.getByText('devices.session.recording').getAttribute('aria-live')).not.toBe(
      'polite'
    );
  });

  it('disables Record when recording is not possible', () => {
    renderBar({ status: 'ready', canRecord: false });

    expect(screen.getByTestId('session-sensor-record').hasAttribute('disabled')).toBe(true);
  });

  it('calls onRecord when Record is pressed and onStop when Stop is pressed', () => {
    const ready = renderBar({ status: 'ready' });
    fireEvent.click(screen.getByTestId('session-sensor-record'));
    expect(ready.onRecord).toHaveBeenCalledTimes(1);
    expect(ready.onStop).not.toHaveBeenCalled();
  });

  it('calls onStop when Stop is pressed while recording', () => {
    const recording = renderBar({ isRecording: true });
    fireEvent.click(screen.getByTestId('session-sensor-stop'));
    expect(recording.onStop).toHaveBeenCalledTimes(1);
    expect(recording.onRecord).not.toHaveBeenCalled();
  });

  it('opens the panel when the bar body is pressed', () => {
    const props = renderBar({ status: 'ready' });
    fireEvent.click(screen.getByText('devices.sensorName · devices.status.ready'));
    expect(props.onOpenPanel).toHaveBeenCalledTimes(1);
    expect(props.onRecord).not.toHaveBeenCalled();
  });
});
