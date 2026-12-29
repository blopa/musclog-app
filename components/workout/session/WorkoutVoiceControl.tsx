import { Mic, SendHorizontal } from 'lucide-react-native';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { usePressTravel } from 'platework/src/skin/usePressTravel';
import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';
import { isPlated } from 'platework/src/theme/skin';
import { addOpacityToHex } from 'platework/theme/color';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { VoiceTranscriptModal } from '@/components/modals/VoiceTranscriptModal';
import { NavOverlayFrame } from '@/components/navigation/NavOverlayFrame';
import { VoiceListeningOverlay } from '@/components/navigation/VoiceListeningOverlay';
import { type HoldToTranscribeOutcome, useHoldToTranscribe } from '@/hooks/useHoldToTranscribe';
import { useLockedHoldGuards } from '@/hooks/useLockedHoldGuards';
import { useSettings } from '@/hooks/useSettings';
import { useSpeechAvailability } from '@/hooks/useSpeechAvailability';
import { useTheme } from '@/hooks/useTheme';
import { openSpeechSetup } from '@/services/speech/speechSetupPrompt';
import {
  type CenterEffect,
  type CenterEvent,
  type CenterGesture,
  type CenterRecording,
  IDLE_CENTER_GESTURE,
  NO_CENTER_DRAG,
  stepCenterGesture,
} from '@/utils/centerButtonGesture';
import { lightImpactHaptic } from '@/utils/feedbackHaptics';
import { isSpeechReady } from '@/utils/speechAvailability';

const keepHolding = () => {};

const KEEP_TOUCH = { top: 4000, bottom: 4000, left: 4000, right: 4000 };

/**
 * react-native-web reports press-in 50 ms late and not at all for a shorter click, which would lose
 * the tap that sends a locked recording. Native Pressable reports it at once and ignores this.
 */
const WEB_PRESS_AT_ONCE = Platform.OS === 'web' ? { delayPressIn: 0 } : null;

const BUTTON_NUDGE = 14;

const COMPACT_BUTTON_SIZE = 48;

const DEFAULT_BUTTON_HEIGHT = 48;

const OVERLAY_BUTTON_GAP = 8;

/** The DOM events that mean a finger or mouse was let go, as opposed to a touch taken away. */
const WEB_RELEASE_EVENTS: ReadonlySet<string> = new Set(['mouseup', 'touchend']);

const pointOf = (event: GestureResponderEvent) => ({
  x: event.nativeEvent.pageX,
  y: event.nativeEvent.pageY,
});

function isWebRelease(event: GestureResponderEvent): boolean {
  // A keyboard release hands react-native-web's handler the bare DOM event, with no nativeEvent.
  const type = (event.nativeEvent as { type?: string } | undefined)?.type;

  return Platform.OS === 'web' && type !== undefined && WEB_RELEASE_EVENTS.has(type);
}

function recordingOf(locked: boolean, idle: boolean): CenterRecording {
  if (locked) {
    return 'locked';
  }

  return idle ? 'none' : 'busy';
}

function isPromiseLike(value: boolean | Promise<boolean>): value is Promise<boolean> {
  return typeof value === 'object' && value !== null && typeof value.then === 'function';
}

export type WorkoutVoiceControlProps = {
  onTranscript: (text: string) => boolean | Promise<boolean>;
  frameHeight: number;
  belowHeight: number;
  compact?: boolean;
  onListeningChange?: (listening: boolean) => void;
  disabled?: boolean;
};

type VoiceFaceProps = {
  icon: typeof Mic;
  label: string;
  compact: boolean;
  active: boolean;
  dimmed: boolean;
  press: SharedValue<number>;
};

function FlatVoiceFace({ icon: Icon, label, compact, active, dimmed }: VoiceFaceProps) {
  const theme = useTheme();
  const backgroundColor = active
    ? theme.colors.accent.primary
    : addOpacityToHex(theme.colors.accent.primary, dimmed ? 0.35 : 0.8);
  const ink = theme.colors.background.card;

  if (compact) {
    return (
      <View
        className="items-center justify-center rounded-full"
        style={{ width: COMPACT_BUTTON_SIZE, height: COMPACT_BUTTON_SIZE, backgroundColor }}
      >
        <Icon size={theme.iconSize.lg} color={ink} strokeWidth={theme.strokeWidth.medium} />
      </View>
    );
  }

  return (
    <View
      className="flex-row items-center justify-center gap-2 rounded-full px-4"
      style={{ minHeight: DEFAULT_BUTTON_HEIGHT, backgroundColor }}
    >
      <Icon size={theme.iconSize.md} color={ink} strokeWidth={theme.strokeWidth.medium} />
      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        className="text-sm font-semibold"
        style={{ color: ink }}
      >
        {label}
      </Text>
    </View>
  );
}

function PlatedVoiceFace({ icon: Icon, label, compact, active, dimmed, press }: VoiceFaceProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const tone = active ? 'pink' : 'yellow';
  const ink = skin.tones[tone].ink;
  const opacity = dimmed ? 0.6 : 1;

  if (compact) {
    return (
      <SkinSurface
        tone={tone}
        plate="md"
        outline="strong"
        radius={COMPACT_BUTTON_SIZE / 2}
        press={press}
        style={{ width: COMPACT_BUTTON_SIZE, height: COMPACT_BUTTON_SIZE }}
        faceStyle={{ alignItems: 'center', justifyContent: 'center', opacity }}
      >
        <Icon size={theme.iconSize.lg} color={ink} strokeWidth={theme.strokeWidth.medium} />
      </SkinSurface>
    );
  }

  return (
    <SkinSurface
      tone={tone}
      plate="sm"
      outline="strong"
      radius={DEFAULT_BUTTON_HEIGHT / 2}
      press={press}
      style={{ minHeight: DEFAULT_BUTTON_HEIGHT }}
      faceClassName="flex-row items-center justify-center gap-2 px-4"
      faceStyle={{ minHeight: DEFAULT_BUTTON_HEIGHT, opacity }}
    >
      <Icon size={theme.iconSize.md} color={ink} strokeWidth={theme.strokeWidth.medium} />
      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        className="text-sm font-semibold"
        style={{ color: ink }}
      >
        {label}
      </Text>
    </SkinSurface>
  );
}

/**
 * Hold-to-talk voice button for the workout session screen. Reuses the same gesture state
 * machine, speech availability, listening overlay and transcript modal as the navigation bar.
 */
export function WorkoutVoiceControl({
  onTranscript,
  frameHeight,
  belowHeight,
  compact = false,
  onListeningChange,
  disabled = false,
}: WorkoutVoiceControlProps) {
  const { t } = useTranslation();
  const { skin } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const speechAvailability = useSpeechAvailability();
  const voiceReady = isSpeechReady(speechAvailability);
  const { voiceAutoSendSeconds } = useSettings();
  const travel = usePressTravel();
  const [buttonHeight, setButtonHeight] = useState(DEFAULT_BUTTON_HEIGHT);
  const [gesture, setGesture] = useState<CenterGesture>(IDLE_CENTER_GESTURE);
  const gestureRef = useRef<CenterGesture>(IDLE_CENTER_GESTURE);
  const [fallbackOutcome, setFallbackOutcome] = useState<HoldToTranscribeOutcome | null>(null);
  const transcriptGenRef = useRef(0);

  const onText = (text: string): boolean => {
    const gen = ++transcriptGenRef.current;
    setFallbackOutcome(null);
    const result = onTranscript(text);
    if (!isPromiseLike(result)) {
      return result;
    }

    void result.then(
      (accepted) => {
        if (transcriptGenRef.current !== gen) {
          return;
        }

        if (!accepted) {
          setFallbackOutcome({ kind: 'text', text });
        }
      },
      () => {
        // Ignore rejections so a failed async transcript handler does not leak an unhandled error.
      }
    );

    return true;
  };

  const {
    phase,
    locked,
    liveText,
    level,
    outcome,
    onPressIn: pressRecorder,
    onPressOut: releaseRecorder,
    lock,
    cancel,
    dismissOutcome,
    downloadLanguage,
    allowBrowserRecognition,
  } = useHoldToTranscribe({
    viaCamera: false,
    autoSendSeconds: voiceAutoSendSeconds,
    onText,
  });

  useEffect(
    () => () => {
      transcriptGenRef.current += 1;
    },
    []
  );

  const handleCancel = useCallback(() => {
    transcriptGenRef.current += 1;
    setFallbackOutcome(null);
    cancel();
    dismissOutcome();
  }, [cancel, dismissOutcome]);

  useLockedHoldGuards(locked, handleCancel);

  const listening = phase !== 'idle';
  const emitListeningChange = useEffectEvent((active: boolean) => {
    onListeningChange?.(active);
  });

  useEffect(() => {
    emitListeningChange(listening);
  }, [listening]);

  const runEffect = (effect: CenterEffect) => {
    switch (effect) {
      case 'pressRecorder':
        transcriptGenRef.current += 1;
        setFallbackOutcome(null);
        pressRecorder();
        break;
      case 'releaseRecorder':
        releaseRecorder();
        break;
      case 'lockRecorder':
        lock();
        break;
      case 'cancelRecorder':
        handleCancel();
        break;
      case 'openCamera':
      case 'openMenu':
      case 'cancelMenu':
      case 'selectionHaptic':
      case 'switchMode':
        break;
    }
  };

  const dispatch = (event: CenterEvent) => {
    const next = stepCenterGesture(gestureRef.current, event, {
      mode: 'voice',
      canRecord: voiceReady,
      canSwitch: false,
      recording: recordingOf(locked, phase === 'idle'),
    });
    gestureRef.current = next.gesture;
    setGesture(next.gesture);
    next.effects.forEach(runEffect);
  };

  const onButtonLayout = (event: LayoutChangeEvent) => {
    const height = Math.round(event.nativeEvent.layout.height);
    if (height > 0) {
      setButtonHeight((current) => (current === height ? current : height));
    }
  };

  const micUnavailable = !voiceReady && !listening;
  const pressableDisabled = disabled && !listening;
  const buttonDisabled = micUnavailable || pressableDisabled;
  const hasGestures = !buttonDisabled;
  const drag = gesture.stage === 'talking' ? gesture.drag : NO_CENTER_DRAG;

  let accessibilityLabel = t('voiceInput.workout.holdToSpeak');
  if (micUnavailable) {
    accessibilityLabel = t('speechRecognition.mic.label');
  }

  if (locked) {
    accessibilityLabel = t('voiceInput.overlay.send');
  }

  const buttonLabel = t(locked ? 'voiceInput.overlay.send' : 'voiceInput.workout.buttonLabel');
  const icon = locked ? SendHorizontal : Mic;
  const faceProps: VoiceFaceProps = {
    icon,
    label: buttonLabel,
    compact,
    active: listening,
    dimmed: buttonDisabled,
    press: travel.progress,
  };

  return (
    <>
      {phase !== 'idle' ? (
        <NavOverlayFrame
          frameHeight={frameHeight > 0 ? frameHeight : windowHeight}
          bottomOffset={belowHeight}
        >
          <VoiceListeningOverlay
            phase={phase}
            locked={locked}
            autoSends={voiceAutoSendSeconds > 0}
            drag={drag}
            onCancel={handleCancel}
            liveText={liveText}
            level={level}
            buttonTop={belowHeight + buttonHeight + OVERLAY_BUTTON_GAP}
            canSwitchToCamera={false}
          />
        </NavOverlayFrame>
      ) : null}
      <Pressable
        testID="session-voice-button"
        disabled={pressableDisabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={micUnavailable ? t('speechRecognition.mic.hint') : undefined}
        accessibilityState={buttonDisabled ? { disabled: true } : undefined}
        className="z-10 select-none"
        style={[hasGestures && Platform.OS === 'web' ? ({ touchAction: 'none' } as object) : null]}
        pressRetentionOffset={hasGestures ? KEEP_TOUCH : undefined}
        cancelable={!hasGestures}
        {...(hasGestures ? WEB_PRESS_AT_ONCE : null)}
        onLongPress={hasGestures ? keepHolding : undefined}
        onPress={() => {
          if (disabled && !listening) {
            return;
          }

          if (micUnavailable) {
            lightImpactHaptic();
            openSpeechSetup('microphone');
            return;
          }

          dispatch({ type: 'press' });
        }}
        onPressIn={
          hasGestures
            ? (event) => {
                travel.onPressIn();
                dispatch({ type: 'pressIn', point: pointOf(event) });
              }
            : undefined
        }
        onPressOut={
          hasGestures
            ? (event) => {
                travel.onPressOut();
                dispatch({ type: 'pressOut', webRelease: isWebRelease(event) });
              }
            : undefined
        }
        onPressMove={
          hasGestures ? (event) => dispatch({ type: 'move', point: pointOf(event) }) : undefined
        }
        onLayout={onButtonLayout}
      >
        <View
          // React Native drops the rest of a touch whose target view is removed, and the icon is
          // replaced under a held finger, so the wrapper takes the touch instead of the icon.
          pointerEvents="box-only"
          style={{
            transform: [
              { translateX: drag.side * BUTTON_NUDGE },
              { translateY: (drag.down - drag.up) * BUTTON_NUDGE },
            ],
          }}
        >
          {isPlated(skin) ? <PlatedVoiceFace {...faceProps} /> : <FlatVoiceFace {...faceProps} />}
        </View>
      </Pressable>
      <VoiceTranscriptModal
        outcome={gesture.stage === 'talking' ? null : (outcome ?? fallbackOutcome)}
        viaCamera={false}
        onClose={() => {
          dismissOutcome();
          setFallbackOutcome(null);
        }}
        onDownloadLanguage={() => {
          setFallbackOutcome(null);
          void downloadLanguage();
        }}
        onAllowBrowser={() => {
          setFallbackOutcome(null);
          void allowBrowserRecognition();
        }}
      />
    </>
  );
}
