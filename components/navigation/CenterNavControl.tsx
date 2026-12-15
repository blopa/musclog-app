import * as Haptics from 'expo-haptics';
import { Camera, Mic, SendHorizontal } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type LayoutRectangle,
  Platform,
  useWindowDimensions,
} from 'react-native';

import { VoiceTranscriptModal } from '@/components/modals/VoiceTranscriptModal';
import { CenterHoldMenu } from '@/components/navigation/CenterHoldMenu';
import { centerButtonDiameter, CenterNavButton } from '@/components/navigation/CenterNavButton';
import { NavOverlayFrame } from '@/components/navigation/NavOverlayFrame';
import { SwitchTargets } from '@/components/navigation/SwitchTargets';
import { VoiceListeningOverlay } from '@/components/navigation/VoiceListeningOverlay';
import { SETTINGS } from '@/constants/settingDefinitions';
import type { ResolvedNavCenterAction } from '@/constants/settings';
import { useSnackbar } from '@/context/SnackbarContext';
import { useVoiceCommands } from '@/context/VoiceCommandContext';
import { SettingsService } from '@/database/services/SettingsService';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useHoldToTranscribe } from '@/hooks/useHoldToTranscribe';
import { useLockedHoldGuards } from '@/hooks/useLockedHoldGuards';
import {
  CENTER_HOLD_MS,
  type CenterEffect,
  type CenterEvent,
  type CenterGesture,
  type CenterRecording,
  IDLE_CENTER_GESTURE,
  NO_CENTER_DRAG,
  stepCenterGesture,
} from '@/utils/centerButtonGesture';
import { selectionHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';

const keepHolding = () => {};

const BUTTON_NUDGE = 14;

const ESTIMATED_BUTTON_SIZE = 80;

const ESTIMATED_BUTTON_Y = 8;

/** The DOM events that mean a finger or mouse was let go, as opposed to a touch taken away. */
const WEB_RELEASE_EVENTS: ReadonlySet<string> = new Set(['mouseup', 'touchend']);

const SWITCHED_MESSAGE = {
  camera: { messageKey: 'voiceInput.switched.camera' },
  voice: { messageKey: 'voiceInput.switched.voice' },
} satisfies Record<ResolvedNavCenterAction, { messageKey: string }>;

const SWITCH_ACTION = {
  camera: { labelKey: 'voiceInput.holdMenu.actionSwitchToVoice' },
  voice: { labelKey: 'voiceInput.holdMenu.actionSwitchToCamera' },
} satisfies Record<ResolvedNavCenterAction, { labelKey: string }>;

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

type CenterNavControlProps = {
  mode: ResolvedNavCenterAction;
  /** Speech recognition is ready: a held microphone records. */
  canRecord: boolean;
  canSwitch: boolean;
  /** Opens the speech recognition set-up; what a microphone that cannot record does when tapped. */
  onSetupVoice: () => void;
  cameraActive: boolean;
  onCameraPress: () => void;
  frameHeight: number;
  autoSendSeconds: number;
};

/**
 * The bottom bar's centre button, camera or microphone. It stays one button through a switch, so a
 * swipe that changes it does not unmount it under the finger. `utils/centerButtonGesture.ts` decides
 * what each touch means; this runs the result.
 */
export function CenterNavControl({
  mode,
  canRecord,
  canSwitch,
  onSetupVoice,
  cameraActive,
  onCameraPress,
  frameHeight,
  autoSendSeconds,
}: CenterNavControlProps) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { ready, submit } = useVoiceCommands();
  const insets = useAppSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [buttonBox, setButtonBox] = useState<LayoutRectangle | null>(null);
  const [gesture, setGesture] = useState<CenterGesture>(IDLE_CENTER_GESTURE);
  const gestureRef = useRef<CenterGesture>(IDLE_CENTER_GESTURE);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStartedAt = useRef(0);
  const shortVoicePress = useRef(false);
  const viaCamera = mode === 'camera';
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
    viaCamera,
    autoSendSeconds,
    onText: (text) => {
      if (ready) {
        submit(text);
      }

      return ready;
    },
  });

  useLockedHoldGuards(locked, cancel);

  const clearHoldTimer = () => {
    if (!holdTimer.current) {
      return;
    }

    clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  useEffect(
    () => () => {
      if (holdTimer.current) {
        clearTimeout(holdTimer.current);
      }
    },
    []
  );

  const switchMode = async () => {
    const next: ResolvedNavCenterAction = viaCamera ? 'voice' : 'camera';
    Haptics.selectionAsync().catch(() => {});
    try {
      await SettingsService.set(SETTINGS.navCenterAction, next);
      showSnackbar('success', t(SWITCHED_MESSAGE[next].messageKey));
    } catch (error) {
      handleError(error, 'navigation.switchCenterButton');
    }
  };

  const runEffect = (effect: CenterEffect) => {
    switch (effect) {
      case 'openCamera':
        onCameraPress();
        break;
      case 'openMenu':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        break;
      case 'cancelMenu':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        break;
      case 'pressRecorder':
        pressRecorder();
        break;
      case 'releaseRecorder':
        releaseRecorder();
        break;
      case 'lockRecorder':
        lock();
        break;
      case 'cancelRecorder':
        cancel();
        dismissOutcome();
        break;
      case 'switchMode':
        void switchMode();
        break;
    }
  };

  const dispatch = (event: CenterEvent) => {
    const next = stepCenterGesture(gestureRef.current, event, {
      mode,
      canRecord,
      canSwitch,
      recording: recordingOf(locked, phase === 'idle'),
    });
    gestureRef.current = next.gesture;
    setGesture(next.gesture);
    if (next.gesture.stage !== 'armed') {
      clearHoldTimer();
    }

    next.effects.forEach(runEffect);
  };

  const onButtonPressIn = (event: GestureResponderEvent) => {
    pressStartedAt.current = Date.now();
    shortVoicePress.current = false;
    clearHoldTimer();
    dispatch({ type: 'pressIn', point: pointOf(event) });
    if (gestureRef.current.stage === 'armed') {
      holdTimer.current = setTimeout(() => dispatch({ type: 'holdElapsed' }), CENTER_HOLD_MS);
    }
  };

  const onButtonLayout = (event: LayoutChangeEvent) => {
    const box = event.nativeEvent.layout;
    setButtonBox((current) =>
      current &&
      current.x === box.x &&
      current.y === box.y &&
      current.width === box.width &&
      current.height === box.height
        ? current
        : box
    );
  };

  const accessibilityActions = [
    ...(viaCamera && canRecord
      ? [{ name: 'record', label: t('voiceInput.holdMenu.actionRecord') }]
      : []),
    ...(canSwitch ? [{ name: 'switch', label: t(SWITCH_ACTION[mode].labelKey) }] : []),
  ];

  const onAccessibilityAction = ({ nativeEvent }: AccessibilityActionEvent) => {
    if (nativeEvent.actionName === 'record' && phase === 'idle') {
      pressRecorder();
      lock();
    } else if (nativeEvent.actionName === 'switch' && phase === 'idle') {
      void switchMode();
    }
  };

  const listening = phase !== 'idle';
  // A microphone that cannot record only opens the set-up. A hold already under way is not cut off.
  const micUnavailable = !viaCamera && !canRecord && !listening;
  // A camera with nothing to record is a plain button: no sliding finger to follow.
  const hasGestures = !micUnavailable && (!viaCamera || canRecord);
  const menuOpen = gesture.stage === 'menu';
  const drag =
    gesture.stage === 'menu' || gesture.stage === 'talking' ? gesture.drag : NO_CENTER_DRAG;
  const micSwitchesToCamera =
    !viaCamera && canSwitch && listening && !locked && phase !== 'finishing';
  const showSwitchTargets = listening ? micSwitchesToCamera : menuOpen && canSwitch;

  const box = buttonBox ?? {
    x: (windowWidth - ESTIMATED_BUTTON_SIZE) / 2,
    y: ESTIMATED_BUTTON_Y,
    width: ESTIMATED_BUTTON_SIZE,
    height: ESTIMATED_BUTTON_SIZE,
  };
  const buttonTop = insets.bottom + box.y + box.height;

  let icon = viaCamera && !listening ? Camera : Mic;
  let label = t(viaCamera && !listening ? 'common.a11y.openCamera' : 'common.a11y.holdToSpeak');
  if (micUnavailable) {
    label = t('speechRecognition.mic.label');
  }

  if (locked) {
    icon = SendHorizontal;
    label = t('voiceInput.overlay.send');
  }

  return (
    <>
      {listening || menuOpen ? (
        <NavOverlayFrame
          frameHeight={frameHeight > 0 ? frameHeight : windowHeight}
          bottomOffset={insets.bottom}
        >
          {phase === 'idle' ? (
            <CenterHoldMenu drag={drag} canSwitch={canSwitch} buttonTop={buttonTop} />
          ) : (
            <VoiceListeningOverlay
              phase={phase}
              locked={locked}
              autoSends={autoSendSeconds > 0}
              drag={drag}
              onCancel={cancel}
              liveText={liveText}
              level={level}
              buttonTop={buttonTop}
              canSwitchToCamera={micSwitchesToCamera}
            />
          )}
          {showSwitchTargets ? (
            <SwitchTargets
              icon={viaCamera ? Mic : Camera}
              side={drag.side}
              spot={{
                centerX: box.x + box.width / 2,
                centerFromBottom: insets.bottom + box.y + box.height / 2,
                radius: centerButtonDiameter(windowWidth) / 2,
              }}
            />
          ) : null}
        </NavOverlayFrame>
      ) : null}
      <CenterNavButton
        icon={icon}
        accessibilityLabel={label}
        accessibilityHint={micUnavailable ? t('speechRecognition.mic.hint') : undefined}
        unavailable={micUnavailable}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={onAccessibilityAction}
        active={listening || menuOpen || (viaCamera && cameraActive)}
        onPress={() => {
          if (micUnavailable) {
            selectionHaptic();
            onSetupVoice();

            return;
          }

          if ((viaCamera && gestureRef.current.stage === 'idle') || shortVoicePress.current) {
            selectionHaptic();
          }
          shortVoicePress.current = false;
          dispatch({ type: 'press' });
        }}
        onPressIn={hasGestures ? onButtonPressIn : undefined}
        onPressOut={
          hasGestures
            ? (event) => {
                shortVoicePress.current =
                  !viaCamera &&
                  gestureRef.current.stage === 'talking' &&
                  Date.now() - pressStartedAt.current < CENTER_HOLD_MS;
                dispatch({ type: 'pressOut', webRelease: isWebRelease(event) });
              }
            : undefined
        }
        onPressMove={
          hasGestures ? (event) => dispatch({ type: 'move', point: pointOf(event) }) : undefined
        }
        offsetX={drag.side * BUTTON_NUDGE}
        offsetY={(drag.down - drag.up) * BUTTON_NUDGE}
        // A long-press handler would swallow the release that opens the camera on a phone, so the
        // camera takes one only on the web, where it keeps the context menu shut.
        onLongPress={hasGestures && (!viaCamera || Platform.OS === 'web') ? keepHolding : undefined}
        onLayout={onButtonLayout}
      />
      <VoiceTranscriptModal
        // A failure that lands under a held finger waits for it: the window would take the touch,
        // and with it the swipe that switches to the camera.
        outcome={gesture.stage === 'talking' ? null : outcome}
        viaCamera={viaCamera}
        onClose={dismissOutcome}
        onDownloadLanguage={() => void downloadLanguage()}
        onAllowBrowser={() => void allowBrowserRecognition()}
      />
    </>
  );
}
