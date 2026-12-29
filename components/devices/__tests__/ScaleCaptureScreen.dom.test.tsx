import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

jest.mock('buffer', () => jest.requireActual('buffer/'));
jest.mock('react-native-ble-plx', () => ({
  BleError: class BleError extends Error {},
  BleErrorCode: {},
  BleManager: class BleManager {},
  ScanMode: { LowLatency: 2 },
  State: {},
}));
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  makeDirectoryAsync: jest.fn(async () => undefined),
  writeAsStringAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => false),
  shareAsync: jest.fn(async () => undefined),
}));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/NavigationMenu', () => ({
  NavigationMenu: () => null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    disabled,
    onPress,
  }: {
    label: string;
    disabled?: boolean;
    onPress: () => void;
  }) => (
    <button type="button" disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/hooks/useKeepScreenAwake', () => ({ useKeepScreenAwake: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatDecimal: (value: number) => String(value) }),
}));
jest.mock('@/utils/appBuildInfo', () => ({
  getAppBuildInfo: () => ({ platform: 'test', osVersion: '1', appVersion: '1' }),
}));
jest.mock('@/services/scales/blePlxScaleRadio', () => ({
  blePlxScaleRadio: {
    readAccess: jest.fn(async () => 'denied'),
    requestAccess: jest.fn(async () => 'denied'),
    readAdapter: jest.fn(async () => 'poweredOn'),
    subscribeAdapter: jest.fn(),
    scan: jest.fn(),
    connect: jest.fn(),
  },
}));

const mockSaveReading = jest.fn();
const mockUndo = jest.fn();

jest.mock('@/database/services/ScaleReadingService', () => ({
  ScaleReadingService: {
    saveReading: (...args: unknown[]) => mockSaveReading(...args),
    undo: (...args: unknown[]) => mockUndo(...args),
    confirmPending: jest.fn(),
    dismissPending: jest.fn(),
  },
}));

import ScaleCaptureScreen from '@/app/app/test/scale-capture';
import { blePlxScaleRadio } from '@/services/scales/blePlxScaleRadio';

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

async function click(label: string) {
  await act(async () => {
    fireEvent.click(screen.getByText(label));
  });
}

function type(placeholder: string, value: string) {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
}

beforeEach(() => {
  jest.useFakeTimers();
  mockSaveReading.mockReset();
  mockUndo.mockReset();
  jest.clearAllMocks();
});

afterEach(() => {
  cleanup();
  jest.useRealTimers();
});

describe('Scale capture screen on the simulated scale', () => {
  it('never touches the real radio and shows the access of the simulated one', async () => {
    render(<ScaleCaptureScreen />);

    await click('Simulated: off');
    await advance(10);

    expect(screen.getByText(/Access: granted/)).toBeTruthy();
    expect(blePlxScaleRadio.scan).not.toHaveBeenCalled();
    expect(blePlxScaleRadio.connect).not.toHaveBeenCalled();
  });

  it('completes a broadcast weigh-in and saves it through the service on request', async () => {
    mockSaveReading.mockResolvedValue({
      kind: 'saved',
      readingId: 'reading-1',
      metricIds: ['m1'],
      dropped: [],
    });
    render(<ScaleCaptureScreen />);
    await click('Simulated: off');
    await advance(10);

    await click('Start listening');
    await advance(3_000);

    expect(screen.getByText('Final: 7.8 kg')).toBeTruthy();
    expect(screen.getAllByText(/QN Scale/).length).toBeGreaterThan(0);

    await click('Save to my data');

    expect(mockSaveReading).toHaveBeenCalledTimes(1);
    expect(mockSaveReading.mock.calls[0][0]).toMatchObject({
      reading: { weightKg: 7.8, adapter: 'QN Scale' },
      profile: { heightCm: null, birthDate: null, sex: null },
    });
    expect(screen.getByText('Saved 1 metric row(s)')).toBeTruthy();
    expect(screen.getByText('Undo')).toBeTruthy();
  });

  it('does not save anything until the button is pressed', async () => {
    render(<ScaleCaptureScreen />);
    await click('Simulated: off');
    await advance(10);

    await click('Start listening');
    await advance(3_000);

    expect(mockSaveReading).not.toHaveBeenCalled();
  });

  it('reads a scale that accepts a connection once a profile is typed', async () => {
    render(<ScaleCaptureScreen />);
    await click('Simulated: off');
    await click('qnGatt');
    await advance(10);

    await click('Start listening');
    await advance(1_200);
    const device = screen
      .getAllByRole('button')
      .find((button) => /mfr · QN Scale/.test(button.textContent ?? ''));
    expect(device).toBeDefined();
    await act(async () => {
      fireEvent.click(device as HTMLElement);
    });

    type('Height (cm)', '180');
    type('Age (years)', '30');
    await click('Male');
    await click("Live read (sends the adapter's protocol frames to the scale)");
    await advance(20_000);

    expect(screen.getByText('Final: 77.95 kg')).toBeTruthy();
  });

  it('shows a blocked state for a simulated radio that is off', async () => {
    render(<ScaleCaptureScreen />);
    await click('Simulated: off');
    await click('bluetoothOff');
    await advance(10);

    await click('Start listening');
    await advance(100);

    expect(screen.getByText(/Stopped: blocked|Not listening: bluetoothOff/)).toBeTruthy();
  });
});
