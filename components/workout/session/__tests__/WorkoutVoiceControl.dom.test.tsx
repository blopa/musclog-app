import { act, fireEvent, render, screen } from '@testing-library/react';

import { WorkoutVoiceControl } from '@/components/workout/session/WorkoutVoiceControl';
import { openSpeechSetup } from '@/services/speech/speechSetupPrompt';
import { darkTheme, THEMES } from '@/theme';
import type { SpeechAvailability } from '@/utils/speechAvailability';

type OverlayProps = {
  phase: string;
  locked: boolean;
  autoSends: boolean;
  buttonTop: number;
  canSwitchToCamera: boolean;
  onCancel: () => void;
};

type FrameProps = {
  frameHeight: number;
  bottomOffset: number;
  children: unknown;
};

type TranscriptProps = {
  outcome: unknown;
  viaCamera?: boolean;
  onClose: () => void;
};

const mockOverlay: { props: OverlayProps | null } = { props: null };
const mockFrame: { props: FrameProps | null } = { props: null };
const mockTranscript: { props: TranscriptProps | null } = { props: null };
const mockUseHoldToTranscribe = jest.fn();
const mockUseLockedHoldGuards = jest.fn();
let capturedOnText: ((text: string) => boolean) | undefined;

const mockHold = {
  phase: 'idle' as 'idle' | 'preparing' | 'listening' | 'finishing',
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

let mockSpeechAvailability: SpeechAvailability = {
  readiness: 'ready',
  provider: 'system',
  model: null,
  reason: null,
};
let mockAutoSendSeconds = 2;
let mockTheme = darkTheme;

jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => mockTheme,
}));
jest.mock('platework/src/hooks/usePlatedSkin', () => ({
  usePlatedSkin: () => {
    if (!mockTheme.skin) {
      throw new Error('usePlatedSkin called on flat theme');
    }

    return mockTheme.skin;
  },
}));
jest.mock('@/hooks/useSpeechAvailability', () => ({
  useSpeechAvailability: () => mockSpeechAvailability,
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ voiceAutoSendSeconds: mockAutoSendSeconds }),
}));
jest.mock('@/services/speech/speechSetupPrompt', () => ({
  openSpeechSetup: jest.fn(),
}));
jest.mock('@/hooks/useHoldToTranscribe', () => ({
  useHoldToTranscribe: (options: { onText?: (text: string) => boolean }) => {
    capturedOnText = options.onText;
    mockUseHoldToTranscribe(options);

    return mockHold;
  },
}));
jest.mock('@/hooks/useLockedHoldGuards', () => ({
  useLockedHoldGuards: (...args: unknown[]) => mockUseLockedHoldGuards(...args),
}));
jest.mock('@/components/navigation/NavOverlayFrame', () => ({
  NavOverlayFrame: (props: FrameProps) => {
    mockFrame.props = props;

    return require('react').createElement(
      'div',
      { 'data-testid': 'overlay-frame' },
      props.children
    );
  },
}));
jest.mock('@/components/navigation/VoiceListeningOverlay', () => ({
  VoiceListeningOverlay: (props: OverlayProps) => {
    mockOverlay.props = props;

    return require('react').createElement('div', { 'data-testid': 'listening-overlay' });
  },
}));
jest.mock('@/components/modals/VoiceTranscriptModal', () => ({
  VoiceTranscriptModal: (props: TranscriptProps) => {
    mockTranscript.props = props;

    return props.outcome
      ? require('react').createElement(
          'div',
          { 'data-testid': 'transcript-modal' },
          JSON.stringify(props.outcome)
        )
      : null;
  },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('lucide-react-native', () => ({
  Mic: () => require('react').createElement('svg', { 'data-testid': 'mic-icon' }),
  SendHorizontal: () => require('react').createElement('svg', { 'data-testid': 'send-icon' }),
}));

const renderControl = (overrides: Partial<Parameters<typeof WorkoutVoiceControl>[0]> = {}) =>
  render(
    <WorkoutVoiceControl
      onTranscript={jest.fn(() => true)}
      frameHeight={800}
      belowHeight={96}
      {...overrides}
    />
  );

describe('WorkoutVoiceControl', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTheme = darkTheme;
    mockSpeechAvailability = {
      readiness: 'ready',
      provider: 'system',
      model: null,
      reason: null,
    };
    mockAutoSendSeconds = 2;
    mockHold.phase = 'idle';
    mockHold.locked = false;
    mockHold.liveText = '';
    mockHold.outcome = null;
    mockOverlay.props = null;
    mockFrame.props = null;
    mockTranscript.props = null;
    capturedOnText = undefined;
  });

  it('renders the mic button with label when ready and compact is false', () => {
    renderControl();

    const button = screen.getByTestId('session-voice-button');
    expect(button.getAttribute('aria-label')).toBe('voiceInput.workout.holdToSpeak');
    expect(button.getAttribute('aria-disabled')).toBeNull();
    expect(screen.getByTestId('mic-icon')).toBeTruthy();
    expect(screen.getByText('voiceInput.workout.buttonLabel')).toBeTruthy();
    expect(mockUseHoldToTranscribe).toHaveBeenCalledWith(
      expect.objectContaining({ viaCamera: false, autoSendSeconds: 2 })
    );
  });

  it('renders a compact circular mic button without text label when compact is true', () => {
    renderControl({ compact: true });

    expect(screen.getByTestId('session-voice-button')).toBeTruthy();
    expect(screen.getByTestId('mic-icon')).toBeTruthy();
    expect(screen.queryByText('voiceInput.workout.buttonLabel')).toBeNull();
  });

  it('renders on a plated skin theme', () => {
    mockTheme = THEMES['kinetic-retro'];
    renderControl();

    expect(screen.getByTestId('session-voice-button')).toBeTruthy();
    expect(screen.getByText('voiceInput.workout.buttonLabel')).toBeTruthy();
  });

  it('disables the button and opens speech setup when microphone is unavailable', () => {
    mockSpeechAvailability = {
      readiness: 'needsDownload',
      provider: 'local',
      model: 'base',
      reason: null,
    };
    renderControl();

    const button = screen.getByTestId('session-voice-button');
    expect(button.getAttribute('aria-label')).toBe('speechRecognition.mic.label');

    fireEvent.mouseDown(button);
    fireEvent.mouseUp(button);
    fireEvent.click(button);

    expect(openSpeechSetup).toHaveBeenCalledWith('microphone');
    expect(mockHold.onPressIn).not.toHaveBeenCalled();
  });

  it('does not open speech setup or record when disabled prop is true', () => {
    mockSpeechAvailability = {
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'platform',
    };
    renderControl({ disabled: true });

    const button = screen.getByTestId('session-voice-button');
    expect(button.getAttribute('aria-disabled')).toBe('true');

    fireEvent.mouseDown(button);
    fireEvent.mouseUp(button);
    fireEvent.click(button);

    expect(openSpeechSetup).not.toHaveBeenCalled();
    expect(mockHold.onPressIn).not.toHaveBeenCalled();
  });

  it('starts and finishes hold-to-talk and invokes onTranscript', () => {
    const onTranscript = jest.fn(() => true);
    renderControl({ onTranscript });

    const button = screen.getByTestId('session-voice-button');
    fireEvent.mouseDown(button);
    expect(mockHold.onPressIn).toHaveBeenCalledTimes(1);

    fireEvent.mouseUp(button);
    expect(mockHold.onPressOut).toHaveBeenCalledTimes(1);

    let accepted: boolean | undefined;
    act(() => {
      accepted = capturedOnText?.('100 kg for 5');
    });

    expect(onTranscript).toHaveBeenCalledWith('100 kg for 5');
    expect(accepted).toBe(true);
    expect(screen.queryByTestId('transcript-modal')).toBeNull();
  });

  it('returns false synchronously so useHoldToTranscribe can open VoiceTranscriptModal', () => {
    const onTranscript = jest.fn(() => false);
    renderControl({ onTranscript });

    let accepted: boolean | undefined;
    act(() => {
      accepted = capturedOnText?.('unknown words');
    });

    expect(onTranscript).toHaveBeenCalledWith('unknown words');
    expect(accepted).toBe(false);
  });

  it('falls back to VoiceTranscriptModal when async onTranscript resolves to false', async () => {
    let resolveTranscript: (value: boolean) => void = () => undefined;
    const onTranscript = jest.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveTranscript = resolve;
        })
    );
    renderControl({ onTranscript });

    let accepted: boolean | undefined;
    act(() => {
      accepted = capturedOnText?.('what did I say');
    });

    expect(accepted).toBe(true);
    expect(screen.queryByTestId('transcript-modal')).toBeNull();

    await act(async () => {
      resolveTranscript(false);
    });

    expect(screen.getByTestId('transcript-modal')).toBeTruthy();
    expect(mockTranscript.props?.outcome).toEqual({ kind: 'text', text: 'what did I say' });
    expect(mockTranscript.props?.viaCamera).toBe(false);

    act(() => {
      mockTranscript.props?.onClose();
    });
    expect(screen.queryByTestId('transcript-modal')).toBeNull();
  });

  it('ignores stale async onTranscript rejections or late false results after a newer transcript', async () => {
    let resolveFirst: (value: boolean) => void = () => undefined;
    let resolveSecond: (value: boolean) => void = () => undefined;
    const onTranscript = jest
      .fn<Promise<boolean>, [string]>()
      .mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            resolveSecond = resolve;
          })
      );
    renderControl({ onTranscript });

    act(() => {
      capturedOnText?.('first');
    });
    act(() => {
      capturedOnText?.('second');
    });

    await act(async () => {
      resolveFirst(false);
    });
    expect(screen.queryByTestId('transcript-modal')).toBeNull();

    await act(async () => {
      resolveSecond(true);
    });
    expect(screen.queryByTestId('transcript-modal')).toBeNull();
  });

  it('shows the listening overlay while active and notifies onListeningChange', () => {
    const onListeningChange = jest.fn();
    mockHold.phase = 'listening';
    mockHold.locked = false;

    const { rerender } = renderControl({ onListeningChange, frameHeight: 820, belowHeight: 90 });

    expect(onListeningChange).toHaveBeenCalledWith(true);
    expect(screen.getByTestId('overlay-frame')).toBeTruthy();
    expect(screen.getByTestId('listening-overlay')).toBeTruthy();
    expect(mockFrame.props?.frameHeight).toBe(820);
    expect(mockFrame.props?.bottomOffset).toBe(90);
    expect(mockOverlay.props?.canSwitchToCamera).toBe(false);
    expect(mockOverlay.props?.buttonTop).toBe(90 + 48 + 8);
    expect(mockOverlay.props?.autoSends).toBe(true);

    mockHold.phase = 'idle';
    rerender(
      <WorkoutVoiceControl
        onTranscript={jest.fn(() => true)}
        frameHeight={820}
        belowHeight={90}
        onListeningChange={onListeningChange}
      />
    );

    expect(onListeningChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByTestId('overlay-frame')).toBeNull();
  });

  it('shows send icon and label while locked and sends on tap', () => {
    mockHold.phase = 'listening';
    mockHold.locked = true;
    renderControl();

    const button = screen.getByTestId('session-voice-button');
    expect(button.getAttribute('aria-label')).toBe('voiceInput.overlay.send');
    expect(screen.getByTestId('send-icon')).toBeTruthy();
    expect(screen.getByText('voiceInput.overlay.send')).toBeTruthy();
    expect(mockUseLockedHoldGuards).toHaveBeenCalledWith(true, expect.any(Function));

    fireEvent.mouseDown(button);
    expect(mockHold.onPressIn).toHaveBeenCalledTimes(1);
  });
});
