/**
 * @jest-environment jsdom
 */

import { act, fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { CameraLaunch } from '@/components/camera/CameraLaunch';

const mockOpenCamera = jest.fn();
const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace };
const mockSkipWhatsNew = jest.fn();
let mockFocused = true;
const mockNavigation = { isFocused: () => mockFocused };
let mockFocusEffect: (() => void) | null = null;
let mockHasCamera = true;
let mockLocked = false;
let mockPending = false;
let mockIsLoading = false;
let mockParams: { mode?: string } = {};

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('react-native', () => ({
  Appearance: {
    getColorScheme: () => 'light',
    addChangeListener: () => ({ remove: jest.fn() }),
  },
  View: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => mockRouter,
  useNavigation: () => mockNavigation,
  useFocusEffect: (effect: () => void) => {
    mockFocusEffect = effect;
  },
}));

jest.mock('@/components/CameraView', () => ({ useHasCamera: () => mockHasCamera }));

jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: () => <div data-testid="lock-gate" />,
}));

jest.mock('@/components/navigation/navDestinations', () => ({ HOME_ROUTE: '/app' }));

jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ onBack }: { onBack: () => void }) => <button onClick={onBack}>back</button>,
}));

jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: () => mockLocked, pending: mockPending }),
}));

jest.mock('@/context/SmartCameraContext', () => ({
  useSmartCamera: () => ({ openCamera: mockOpenCamera }),
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ isLoading: mockIsLoading }),
}));

jest.mock('@/hooks/useWhatsNewAutoFlow', () => ({
  skipWhatsNewThisSession: () => mockSkipWhatsNew(),
}));

const closeCamera = () => act(() => mockOpenCamera.mock.calls[0][0].onClose());

describe('CameraLaunch', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFocused = true;
    mockFocusEffect = null;
    mockHasCamera = true;
    mockLocked = false;
    mockPending = false;
    mockIsLoading = false;
    mockParams = {};
  });

  it('opens the camera once and skips the announcements', () => {
    const { rerender } = render(<CameraLaunch />);
    rerender(<CameraLaunch />);

    expect(mockOpenCamera).toHaveBeenCalledTimes(1);
    expect(mockOpenCamera).toHaveBeenCalledWith(
      expect.objectContaining({ showBarcodeTextSearch: true })
    );
    expect(mockSkipWhatsNew).toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('opens in label mode when the address asks for it', () => {
    mockParams = { mode: 'label' };
    render(<CameraLaunch />);

    expect(mockOpenCamera).toHaveBeenCalledWith(expect.objectContaining({ mode: 'ai-label-scan' }));
  });

  it('leaves the mode to the camera for any other address', () => {
    mockParams = { mode: 'something' };
    render(<CameraLaunch />);

    expect(mockOpenCamera.mock.calls[0][0].mode).toBeUndefined();
  });

  it('goes Home when the camera closes', () => {
    render(<CameraLaunch />);
    closeCamera();

    expect(mockReplace).toHaveBeenCalledWith('/app');
  });

  it('leaves the screen that took over alone, and goes Home when it gets focus back', () => {
    render(<CameraLaunch />);
    mockFocused = false;
    closeCamera();
    expect(mockReplace).not.toHaveBeenCalled();

    mockFocused = true;
    act(() => mockFocusEffect?.());
    expect(mockReplace).toHaveBeenCalledWith('/app');
  });

  it('waits for the settings before opening', () => {
    mockIsLoading = true;
    const { rerender } = render(<CameraLaunch />);
    expect(mockOpenCamera).not.toHaveBeenCalled();

    mockIsLoading = false;
    rerender(<CameraLaunch />);
    expect(mockOpenCamera).toHaveBeenCalledTimes(1);
  });

  it('goes Home on a device without a camera', () => {
    mockHasCamera = false;
    render(<CameraLaunch />);

    expect(mockOpenCamera).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/app');
  });

  it('shows the lock with a way Home, and opens the camera once unlocked', () => {
    mockLocked = true;
    const { getByRole, queryByTestId, rerender } = render(<CameraLaunch />);

    expect(queryByTestId('lock-gate')).not.toBeNull();
    expect(mockOpenCamera).not.toHaveBeenCalled();
    fireEvent.click(getByRole('button', { name: 'back' }));
    expect(mockReplace).toHaveBeenCalledWith('/app');

    mockLocked = false;
    rerender(<CameraLaunch />);
    expect(queryByTestId('lock-gate')).toBeNull();
    expect(mockOpenCamera).toHaveBeenCalledTimes(1);
  });

  it('draws no lock while the lock settings are still loading', () => {
    mockPending = true;
    mockLocked = true;
    const { queryByTestId } = render(<CameraLaunch />);

    expect(queryByTestId('lock-gate')).toBeNull();
    expect(mockOpenCamera).not.toHaveBeenCalled();
  });
});
