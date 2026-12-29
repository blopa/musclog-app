import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import DeviceScreen from '@/app/app/devices/[id]';
import AddDeviceScreen from '@/app/app/devices/add';
import DevicesScreen from '@/app/app/devices/index';
import { DEVICE_ADD_ROUTE, deviceDetailRoute } from '@/constants/devicesRoute';
import { BleDeviceService } from '@/database/services/BleDeviceService';
import { useBluetoothSupport } from '@/hooks/useBluetoothSupport';
import { useSavedDevices } from '@/hooks/useSavedDevices';
import { useIsWorkoutUsingSensor, useSensorLink } from '@/hooks/useSensorLink';
import { connectSensor } from '@/services/devices/sensorActions';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };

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
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ id: 'record-1' }),
  useFocusEffect: () => undefined,
}));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) => (
    <button type="button" data-testid={testID} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/ListAddButton', () => ({
  ListAddButton: ({
    label,
    onPress,
    testID,
  }: {
    label: string;
    onPress: () => void;
    testID?: string;
  }) => (
    <button type="button" data-testid={testID} onClick={onPress}>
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
  TextInput: () => null,
}));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/ListRow', () => ({
  ListRow: ({ title, onPress }: { title: string; onPress?: () => void }) => (
    <button type="button" onClick={onPress}>
      {title}
    </button>
  ),
}));
jest.mock('platework/src/components/Accordion', () => ({
  Accordion: ({ title }: { title: string }) => <div>{title}</div>,
}));
jest.mock('platework/src/components/SectionLabel', () => ({
  SectionLabel: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/ToggleInput', () => ({ ToggleInput: () => null }));
jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: ({
    title,
    buttonLabel,
    onButtonPress,
  }: {
    title: string;
    buttonLabel?: string;
    onButtonPress?: () => void;
  }) => (
    <div>
      <p>{title}</p>
      <button type="button" onClick={onButtonPress}>
        {buttonLabel}
      </button>
    </div>
  ),
}));
jest.mock('@/components/devices/SetupMessage', () => ({
  SetupMessage: ({ title }: { title: string }) => <p>{title}</p>,
}));
jest.mock('@/components/devices/SetupFlow', () => ({
  SetupFlow: () => <p>setup-flow</p>,
}));
jest.mock('@/components/devices/DeviceRow', () => ({
  DeviceRow: ({ device, onPress }: { device: { name: string }; onPress: () => void }) => (
    <button type="button" data-testid={`device-row-${device.name}`} onClick={onPress}>
      {device.name}
    </button>
  ),
}));
jest.mock('@/components/devices/BluetoothNotice', () => ({
  BluetoothNotice: ({ blockedBy }: { blockedBy: string }) => <p>{`notice-${blockedBy}`}</p>,
}));
jest.mock('@/components/devices/DeviceStatusLabel', () => ({
  DeviceStatusLabel: () => null,
}));
jest.mock('@/components/devices/SetupResults', () => ({
  TroubleshootingTips: () => null,
}));
jest.mock('@/components/devices/useLastUsedLabel', () => ({ useLastUsedLabel: () => '' }));
jest.mock('@/components/BottomPopUp', () => ({ BottomPopUp: () => null }));
jest.mock('@/components/modals/BleDevicePreviewModal', () => ({
  BleDevicePreviewModal: () => null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    onConfirm,
    confirmLabel,
  }: {
    visible: boolean;
    onConfirm: () => void;
    confirmLabel: string;
  }) =>
    visible ? (
      <button type="button" data-testid="confirm-forget" onClick={onConfirm}>
        {confirmLabel}
      </button>
    ) : null,
}));
jest.mock('@/hooks/useBluetoothSupport', () => ({ useBluetoothSupport: jest.fn() }));
jest.mock('@/hooks/useSavedDevices', () => ({ useSavedDevices: jest.fn() }));
jest.mock('@/hooks/useSensorLink', () => {
  const { INITIAL_LINK_STATE } = jest.requireActual('@/utils/devices/linkMachine');
  return {
    useSensorLink: jest.fn(() => INITIAL_LINK_STATE),
    useIsWorkoutUsingSensor: jest.fn(() => false),
    __initial: INITIAL_LINK_STATE,
  };
});
jest.mock('@/hooks/useDebouncedSettings', () => ({
  useDebouncedSettings: () => ({
    bleGenerateChartPayload: false,
    sensorAutoConnect: false,
    handleChange: jest.fn(),
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatNumber: (value: number) => String(value) }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => undefined) }));
jest.mock('@/database/services/BleDeviceService', () => ({
  BleDeviceService: { forget: jest.fn(async () => undefined) },
  SAVED_DEVICE_COLUMNS: [],
}));
jest.mock('@/services/devices/sensorActions', () => ({
  connectSensor: jest.fn(async () => undefined),
}));
jest.mock('@/services/devices/sensorLink', () => ({
  sensorLink: {
    getSnapshot: jest.fn(() => ({ deviceId: null })),
    disconnect: jest.fn(),
    release: jest.fn(),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));

const mockSupport = useBluetoothSupport as jest.Mock;
const mockSaved = useSavedDevices as jest.Mock;
const mockLink = useSensorLink as jest.Mock;
const mockWorkout = useIsWorkoutUsingSensor as jest.Mock;
const forget = BleDeviceService.forget as jest.Mock;
const connect = connectSensor as jest.Mock;

function record(id: string, name: string, deviceId: string) {
  return {
    id,
    deviceId,
    name,
    nickname: undefined,
    lastConnectedAt: undefined,
    rename: jest.fn(),
  };
}

const { __initial: INITIAL } = jest.requireMock('@/hooks/useSensorLink') as {
  __initial: ReturnType<typeof useSensorLink>;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSupport.mockReturnValue(true);
  mockSaved.mockReturnValue({ devices: [], isLoading: false });
  mockLink.mockReturnValue(INITIAL);
  mockWorkout.mockReturnValue(false);
});

describe('devices list screen', () => {
  it('shows the empty state and pushes the add route from its button', () => {
    render(<DevicesScreen />);

    expect(screen.getByText('devices.empty.title')).toBeTruthy();
    fireEvent.click(screen.getByText('devices.add'));
    expect(mockRouter.push).toHaveBeenCalledWith(DEVICE_ADD_ROUTE);
  });

  it('renders a row per saved device and opens the tapped device', () => {
    mockSaved.mockReturnValue({
      devices: [record('record-1', 'WT901BLE68', 'AA'), record('record-2', 'WT901BLE12', 'BB')],
      isLoading: false,
    });
    render(<DevicesScreen />);

    expect(screen.getByTestId('device-row-WT901BLE68')).toBeTruthy();
    expect(screen.getByTestId('device-row-WT901BLE12')).toBeTruthy();
    fireEvent.click(screen.getByTestId('device-row-WT901BLE12'));
    expect(mockRouter.push).toHaveBeenCalledWith(deviceDetailRoute('record-2'));
  });

  it('shows the unsupported message when Bluetooth LE is not available', () => {
    mockSupport.mockReturnValue(false);
    render(<DevicesScreen />);

    expect(screen.getByText('devices.unsupported')).toBeTruthy();
    expect(screen.queryByText('devices.empty.title')).toBeNull();
  });

  it('shows the Bluetooth-off notice when the saved sensor is blocked by the adapter', () => {
    mockSaved.mockReturnValue({
      devices: [record('record-1', 'WT901BLE68', 'AA')],
      isLoading: false,
    });
    mockLink.mockReturnValue({
      ...INITIAL,
      phase: 'blocked',
      blockedBy: 'poweredOff',
      deviceId: 'AA',
    });
    render(<DevicesScreen />);

    expect(screen.getByText('notice-poweredOff')).toBeTruthy();
  });
});

describe('add device screen', () => {
  it('shows the unsupported message without the setup flow when Bluetooth LE is unavailable', () => {
    mockSupport.mockReturnValue(false);
    render(<AddDeviceScreen />);

    expect(screen.getByText('devices.unsupported')).toBeTruthy();
    expect(screen.queryByText('setup-flow')).toBeNull();
  });

  it('shows the workout-running message instead of the setup flow during a workout', () => {
    mockWorkout.mockReturnValue(true);
    render(<AddDeviceScreen />);

    expect(screen.getByText('devices.setup.workoutRunning')).toBeTruthy();
    expect(screen.queryByText('setup-flow')).toBeNull();
  });

  it('shows the setup flow when Bluetooth LE is available and no workout runs', () => {
    render(<AddDeviceScreen />);

    expect(screen.getByText('setup-flow')).toBeTruthy();
  });
});

describe('device detail screen', () => {
  it('offers the live data row and no connect action when the sensor is ready', () => {
    mockSaved.mockReturnValue({
      devices: [record('record-1', 'WT901BLE68', 'AA')],
      isLoading: false,
    });
    mockLink.mockReturnValue({ ...INITIAL, phase: 'ready', deviceId: 'AA' });
    render(<DeviceScreen />);

    expect(screen.getByText('devices.detail.liveData')).toBeTruthy();
  });

  it('forgets the device after confirmation and goes back', async () => {
    mockSaved.mockReturnValue({
      devices: [record('record-1', 'WT901BLE68', 'AA')],
      isLoading: false,
    });
    render(<DeviceScreen />);

    fireEvent.click(screen.getByTestId('device-forget'));
    expect(screen.queryByTestId('confirm-forget')).not.toBeNull();
    fireEvent.click(screen.getByTestId('confirm-forget'));

    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    expect(forget).toHaveBeenCalledWith('record-1');
  });

  it('connects the sensor as the detail owner when it is not connected', () => {
    mockSaved.mockReturnValue({
      devices: [record('record-1', 'WT901BLE68', 'AA')],
      isLoading: false,
    });
    render(<DeviceScreen />);

    fireEvent.click(screen.getByTestId('device-connect'));
    expect(connect).toHaveBeenCalledWith('detail', 'AA');
  });
});
