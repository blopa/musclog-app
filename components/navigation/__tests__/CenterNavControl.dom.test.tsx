import { act, render, screen } from '@testing-library/react';

import { CenterNavControl } from '@/components/navigation/CenterNavControl';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { CENTER_HOLD_MS } from '@/utils/centerButtonGesture';
import { lightImpactHaptic, longPressHaptic, selectionHaptic } from '@/utils/feedbackHaptics';

type ButtonProps = {
  accessibilityActions?: { name: string }[];
  onAccessibilityAction?: (event: { nativeEvent: { actionName: string } }) => void;
  onPress: () => void;
  onPressIn?: (event: unknown) => void;
  onPressOut?: (event: unknown) => void;
  onPressMove?: (event: unknown) => void;
};

type TranscriptProps = { outcome: unknown };

const mockButton: { props: ButtonProps | null } = { props: null };
const mockTranscript: { props: TranscriptProps | null } = { props: null };
const mockShowSnackbar = jest.fn();
const mockSubmit = jest.fn();
const mockHandleError = jest.fn();
const mockUseLockedHoldGuards = jest.fn();
const mockUseHoldToTranscribe = jest.fn();
const mockHold = {
  phase: 'idle',
  locked: false,
  liveText: '',
  level: 0,
  outcome: null as unknown,
  onPressIn: jest.fn(),
  onPressOut: jest.fn(),
  lock: jest.fn(),
  cancel: jest.fn(),
  dismissOutcome: jest.fn(),
  downloadLanguage: jest.fn(),
  allowBrowserRecognition: jest.fn(),
};

jest.mock('platework/src/components/NavBarCenterButton', () => ({
  centerButtonDiameter: () => 80,
  NavBarCenterButton: (props: unknown) => {
    mockButton.props = props as ButtonProps;

    return null;
  },
}));
jest.mock('@/components/navigation/CenterHoldMenu', () => ({
  CenterHoldMenu: () => require('react').createElement('div', { 'data-testid': 'hold-menu' }),
}));
jest.mock('@/components/navigation/VoiceListeningOverlay', () => ({
  VoiceListeningOverlay: () =>
    require('react').createElement('div', { 'data-testid': 'listening-overlay' }),
}));
jest.mock('@/components/navigation/SwitchTargets', () => ({
  SwitchTargets: () => require('react').createElement('div', { 'data-testid': 'switch-targets' }),
}));
jest.mock('@/components/navigation/NavOverlayFrame', () => ({
  NavOverlayFrame: ({ children }: { children: unknown }) =>
    require('react').createElement('div', { 'data-testid': 'overlay-frame' }, children as never),
}));
jest.mock('@/components/modals/VoiceTranscriptModal', () => ({
  VoiceTranscriptModal: (props: unknown) => {
    mockTranscript.props = props as TranscriptProps;

    return null;
  },
}));
jest.mock('@/hooks/useHoldToTranscribe', () => ({
  useHoldToTranscribe: (options: unknown) => {
    mockUseHoldToTranscribe(options);

    return mockHold;
  },
}));
jest.mock('@/hooks/useLockedHoldGuards', () => ({
  useLockedHoldGuards: (...args: unknown[]) => mockUseLockedHoldGuards(...args),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/context/VoiceCommandContext', () => ({
  useVoiceCommands: () => ({ ready: true, submit: mockSubmit }),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));
jest.mock('@/utils/feedbackHaptics', () => ({
  lightImpactHaptic: jest.fn(),
  longPressHaptic: jest.fn(),
  selectionHaptic: jest.fn(),
}));
jest.mock('@/hooks/useAppSafeAreaInsets', () => ({
  useAppSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('lucide-react-native', () => ({
  Camera: () => null,
  Mic: () => null,
  SendHorizontal: () => null,
}));

const point = (x: number, y: number) => ({ nativeEvent: { pageX: x, pageY: y } });

const buttonProps = () => {
  if (!mockButton.props) {
    throw new Error('NavBarCenterButton was not rendered');
  }

  return mockButton.props;
};

const renderControl = (overrides: Partial<Parameters<typeof CenterNavControl>[0]> = {}) =>
  render(
    <CenterNavControl
      mode="camera"
      canRecord
      canSwitch
      onSetupVoice={jest.fn()}
      cameraActive={false}
      onCameraPress={jest.fn()}
      frameHeight={800}
      autoSendSeconds={2}
      {...overrides}
    />
  );

const holdAt = (x: number, y: number) => {
  act(() => {
    buttonProps().onPressIn?.(point(x, y));
  });
  act(() => {
    jest.advanceTimersByTime(CENTER_HOLD_MS);
  });
};

describe('CenterNavControl', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockHold.phase = 'idle';
    mockHold.locked = false;
    mockHold.outcome = null;
    mockButton.props = null;
    mockTranscript.props = null;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('opens the camera on a tap without starting a recording', () => {
    const onCameraPress = jest.fn();
    renderControl({ onCameraPress });

    act(() => {
      buttonProps().onPressIn?.(point(10, 10));
    });
    act(() => {
      buttonProps().onPressOut?.(point(10, 10));
    });
    act(() => {
      buttonProps().onPress();
    });

    expect(onCameraPress).toHaveBeenCalledTimes(1);
    expect(selectionHaptic).toHaveBeenCalledTimes(1);
    expect(mockHold.onPressIn).not.toHaveBeenCalled();
  });

  it('opens the camera with selection feedback when press arrives before pressOut', () => {
    const onCameraPress = jest.fn();
    renderControl({ onCameraPress });

    act(() => {
      buttonProps().onPressIn?.(point(10, 10));
      buttonProps().onPress();
      buttonProps().onPressOut?.(point(10, 10));
    });

    expect(onCameraPress).toHaveBeenCalledTimes(1);
    expect(selectionHaptic).toHaveBeenCalledTimes(1);
  });

  it('hands the chosen pause to the recorder', () => {
    renderControl({ autoSendSeconds: 10 });

    expect(mockUseHoldToTranscribe).toHaveBeenLastCalledWith(
      expect.objectContaining({ autoSendSeconds: 10 })
    );
  });

  it('shows the hold menu after a long press, and letting go opens the camera', () => {
    const onCameraPress = jest.fn();
    renderControl({ onCameraPress });

    holdAt(10, 10);
    expect(screen.getByTestId('hold-menu')).toBeTruthy();
    expect(lightImpactHaptic).toHaveBeenCalledTimes(1);

    act(() => {
      buttonProps().onPressOut?.(point(10, 10));
    });
    act(() => {
      buttonProps().onPress();
    });

    expect(onCameraPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('hold-menu')).toBeNull();
    expect(selectionHaptic).not.toHaveBeenCalled();
    expect(longPressHaptic).not.toHaveBeenCalled();
  });

  it('starts a locked recording when the held finger moves up', () => {
    const onCameraPress = jest.fn();
    renderControl({ onCameraPress });

    holdAt(100, 300);
    act(() => {
      buttonProps().onPressMove?.(point(100, 230));
    });

    act(() => {
      buttonProps().onPressOut?.(point(100, 230));
    });
    act(() => {
      buttonProps().onPress();
    });

    expect(mockHold.onPressIn).toHaveBeenCalledTimes(1);
    expect(mockHold.lock).toHaveBeenCalledTimes(1);
    expect(mockHold.onPressOut).not.toHaveBeenCalled();
    expect(onCameraPress).not.toHaveBeenCalled();
  });

  it('switches the centre button to the microphone when the held finger moves sideways', async () => {
    const onCameraPress = jest.fn();
    renderControl({ onCameraPress });

    holdAt(100, 300);
    await act(async () => {
      buttonProps().onPressMove?.(point(190, 300));
    });

    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.navCenterAction, 'voice');
    expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'voiceInput.switched.voice');

    act(() => {
      buttonProps().onPressOut?.(point(190, 300));
    });
    act(() => {
      buttonProps().onPress();
    });

    expect(onCameraPress).not.toHaveBeenCalled();
  });

  it('cancels the recording and switches to the camera when a voice hold is swiped sideways', async () => {
    renderControl({ mode: 'voice' });

    act(() => {
      buttonProps().onPressIn?.(point(100, 300));
    });
    await act(async () => {
      buttonProps().onPressMove?.(point(10, 300));
    });

    expect(mockHold.cancel).toHaveBeenCalled();
    expect(mockHold.dismissOutcome).toHaveBeenCalled();
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.navCenterAction, 'camera');
  });

  it('hides a failure from the transcript modal until the held finger is released', () => {
    renderControl({ mode: 'voice' });
    mockHold.outcome = { kind: 'failure', failure: 'permission' };

    act(() => {
      buttonProps().onPressIn?.(point(100, 300));
    });

    expect(mockTranscript.props?.outcome).toBeNull();

    act(() => {
      buttonProps().onPressOut?.(point(100, 300));
    });

    expect(mockTranscript.props?.outcome).toEqual({ kind: 'failure', failure: 'permission' });
  });

  it('starts a recording from the record accessibility action', () => {
    renderControl();

    act(() => {
      buttonProps().onAccessibilityAction?.({ nativeEvent: { actionName: 'record' } });
    });

    expect(mockHold.onPressIn).toHaveBeenCalledTimes(1);
    expect(mockHold.lock).toHaveBeenCalledTimes(1);
  });

  it('is a plain camera button with no gestures or actions when nothing can be recorded', () => {
    const onCameraPress = jest.fn();
    renderControl({ canRecord: false, canSwitch: false, onCameraPress });

    expect(buttonProps().onPressIn).toBeUndefined();
    expect(buttonProps().onPressMove).toBeUndefined();
    expect(buttonProps().onPressOut).toBeUndefined();
    expect(buttonProps().accessibilityActions).toEqual([]);

    act(() => {
      buttonProps().onPress();
    });

    expect(onCameraPress).toHaveBeenCalledTimes(1);
  });

  it('shows an unavailable microphone with its label and hint, and no gestures', () => {
    renderControl({ mode: 'voice', canRecord: false, canSwitch: false });

    expect(buttonProps().unavailable).toBe(true);
    expect(buttonProps().accessibilityLabel).toBe('speechRecognition.mic.label');
    expect(buttonProps().accessibilityHint).toBe('speechRecognition.mic.hint');
    expect(buttonProps().onPressIn).toBeUndefined();
    expect(buttonProps().onPressOut).toBeUndefined();
    expect(buttonProps().onPressMove).toBeUndefined();
    expect(buttonProps().onLongPress).toBeUndefined();
  });

  it('opens speech set-up, and never records, when an unavailable microphone is tapped', () => {
    const onSetupVoice = jest.fn();
    renderControl({ mode: 'voice', canRecord: false, canSwitch: false, onSetupVoice });

    act(() => {
      buttonProps().onPress();
    });

    expect(onSetupVoice).toHaveBeenCalledTimes(1);
    expect(selectionHaptic).toHaveBeenCalledTimes(1);
    expect(mockHold.onPressIn).not.toHaveBeenCalled();
    expect(mockHold.lock).not.toHaveBeenCalled();
    expect(mockHold.cancel).not.toHaveBeenCalled();
  });

  it('gives a short microphone tap selection feedback, but not a held recording', () => {
    renderControl({ mode: 'voice' });
    act(() => {
      buttonProps().onPressIn?.(point(10, 10));
      buttonProps().onPressOut?.(point(10, 10));
      buttonProps().onPress();
    });
    expect(selectionHaptic).toHaveBeenCalledTimes(1);

    jest.mocked(selectionHaptic).mockClear();
    act(() => {
      buttonProps().onPressIn?.(point(10, 10));
      jest.advanceTimersByTime(CENTER_HOLD_MS);
      buttonProps().onPressOut?.(point(10, 10));
      buttonProps().onPress();
    });
    expect(selectionHaptic).not.toHaveBeenCalled();
  });

  it('keeps the microphone available and its gestures when speech recognition is ready', () => {
    renderControl({ mode: 'voice', canRecord: true });

    expect(buttonProps().unavailable).toBe(false);
    expect(buttonProps().accessibilityHint).toBeUndefined();
    expect(buttonProps().onPressIn).toBeDefined();
    expect(buttonProps().onPressOut).toBeDefined();
    expect(buttonProps().onPressMove).toBeDefined();

    act(() => {
      buttonProps().onPressIn?.(point(100, 300));
    });

    expect(mockHold.onPressIn).toHaveBeenCalledTimes(1);
  });

  it('keeps a plain camera button when speech recognition is not ready', () => {
    const onCameraPress = jest.fn();
    const onSetupVoice = jest.fn();
    renderControl({
      mode: 'camera',
      canRecord: false,
      canSwitch: false,
      onCameraPress,
      onSetupVoice,
    });

    expect(buttonProps().unavailable).toBe(false);
    expect(buttonProps().onPressIn).toBeUndefined();
    expect(buttonProps().onPressMove).toBeUndefined();
    expect(buttonProps().onPressOut).toBeUndefined();
    expect(buttonProps().accessibilityActions?.map((action) => action.name)).not.toContain(
      'record'
    );

    act(() => {
      buttonProps().onPress();
    });

    expect(onCameraPress).toHaveBeenCalledTimes(1);
    expect(onSetupVoice).not.toHaveBeenCalled();
  });

  it('offers switching from an unavailable microphone and performs it', () => {
    renderControl({ mode: 'voice', canRecord: false, canSwitch: true });

    expect(buttonProps().accessibilityActions?.map((action) => action.name)).toContain('switch');

    act(() => {
      buttonProps().onAccessibilityAction?.({ nativeEvent: { actionName: 'switch' } });
    });

    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.navCenterAction, 'camera');
  });

  it('keeps the gestures of a hold already under way on an unavailable microphone', () => {
    mockHold.phase = 'listening';
    renderControl({ mode: 'voice', canRecord: false, canSwitch: false });

    expect(buttonProps().unavailable).toBe(false);
    expect(buttonProps().accessibilityHint).toBeUndefined();
    expect(buttonProps().onPressIn).toBeDefined();
    expect(buttonProps().onPressOut).toBeDefined();
    expect(buttonProps().onPressMove).toBeDefined();
  });

  it('never starts the recorder from a long hold and upward move on a camera with no speech', () => {
    renderControl({ mode: 'camera', canRecord: false, canSwitch: false });

    holdAt(100, 300);
    act(() => {
      buttonProps().onPressMove?.(point(100, 230));
    });
    act(() => {
      buttonProps().onPressOut?.(point(100, 230));
    });

    expect(mockHold.onPressIn).not.toHaveBeenCalled();
    expect(mockHold.lock).not.toHaveBeenCalled();
  });
});
