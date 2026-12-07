import * as Haptics from 'expo-haptics';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { LOGGY_POSES } from '@/components/loggy/animated/loggyPoses';
import { LoggyPose } from '@/components/LoggyPose';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useRestGameHighscore } from '@/hooks/useRestGameHighscore';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useUser } from '@/hooks/useUser';
import { recordRestGameStreak } from '@/services/restGameHighscore';
import { addOpacityToHex } from '@/theme.tokens';
import {
  advance,
  type Band,
  benchClockMs,
  createRound,
  type GameState,
  press,
  type Result,
  ringOpacity,
  ringScale,
  type ThresholdBands,
  thresholdBands,
} from '@/utils/restGame/restGameEngine';
import { trainingRules } from '@/utils/rules/training';

const BAR_AT_BOTTOM = 0.42;
const BAR_LEAVES_BOTTOM = 0.5;
const BAR_AT_TOP = 0.8;

const animation = LOGGY_POSES.benching.animation;
const barbellFrames = animation.layers.barbell.frames;

function keyframeMs(at: number): number {
  const frame = barbellFrames.find((candidate) => candidate.at === at);
  if (!frame) {
    throw new Error(`benching barbell layer has no keyframe at ${at}`);
  }

  return frame.at * animation.loopMs;
}

const segments = {
  downEnd: keyframeMs(BAR_AT_BOTTOM),
  holdEnd: keyframeMs(BAR_LEAVES_BOTTOM),
  upEnd: keyframeMs(BAR_AT_TOP),
};

export function useRestGameAvailable(resting: boolean): boolean {
  const { restGame, showLoggy, animatedLoggy } = useSettings();
  const reduceMotion = useReducedMotion();

  return resting && restGame && showLoggy && animatedLoggy && !reduceMotion;
}

const RING_BORDER = 3;

const RESULT_KEYS = {
  perfect: 'trainingFlow.restGame.perfect',
  good: 'trainingFlow.restGame.good',
  miss: 'trainingFlow.restGame.miss',
} as const satisfies Record<Result, string>;

function centeredCircle(box: number, diameter: number) {
  const offset = (box - diameter) / 2;

  return {
    position: 'absolute' as const,
    top: offset,
    left: offset,
    width: diameter,
    height: diameter,
    borderRadius: diameter / 2,
  };
}

function bandRing(box: number, targetRadius: number, band: Band) {
  return {
    ...centeredCircle(box, 2 * targetRadius * band.outer),
    borderWidth: targetRadius * (band.outer - band.inner),
  };
}

export function RestGame() {
  const { t } = useTranslation();
  const theme = useTheme();
  const cramped = useIsCramped();
  const { restTimerHaptics } = useSettings();
  const { user } = useUser();
  const highscore = useRestGameHighscore();
  const [feedback, setFeedback] = useState<Result | null>(null);
  const [streak, setStreak] = useState(0);
  const [bands, setBands] = useState<ThresholdBands | null>(null);
  const state = useSharedValue<GameState | null>(null);
  const clock = useSharedValue(0);
  const closingScale = useSharedValue(0);
  const closingOpacity = useSharedValue(0);
  const box = cramped ? 112 : 140;
  const targetRadius = box / 2 / trainingRules.restGame.ringStartScale;

  const report = useCallback(
    (result: Result | null, count: number) => {
      setFeedback(result);
      setStreak(count);
      if (result && result !== 'miss') {
        void recordRestGameStreak(count);
        if (restTimerHaptics) {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
      }
    },
    [restTimerHaptics]
  );

  const startRound = useCallback((round: GameState) => setBands(thresholdBands(round)), []);

  useFrameCallback(() => {
    const now = Date.now();
    const previous = state.value;
    if (!previous) {
      const first = createRound(now, Math.random);
      state.value = first;
      scheduleOnRN(startRound, first);
      return;
    }

    const next = advance(previous, now, Math.random);
    state.value = next;
    if (next.hitAt !== previous.hitAt) {
      scheduleOnRN(startRound, next);
    }

    clock.value = benchClockMs(next, now, segments);
    closingScale.value = ringScale(next, now);
    closingOpacity.value = ringOpacity(next, now);
    if (previous.result !== next.result) {
      scheduleOnRN(report, next.result, next.streak);
    }
  });
  const handleTap = useCallback(() => {
    'worklet';
    const previous = state.value;
    if (!previous) {
      return;
    }

    const next = press(previous, Date.now());
    state.set(next);
    if (previous.result !== next.result) {
      scheduleOnRN(report, next.result, next.streak);
    }
  }, [state, report]);
  const tap = Gesture.Tap().onBegin(handleTap);

  const closingStyle = useAnimatedStyle(() => ({
    opacity: closingOpacity.value,
    transform: [{ scale: closingScale.value }],
  }));

  return (
    <GestureDetector gesture={tap}>
      <View
        accessibilityRole="button"
        accessible
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => {
          const previous = state.value;
          if (!previous) {
            return;
          }

          const next = press(previous, Date.now());
          state.set(next);
          if (previous.result !== next.result) {
            report(next.result, next.streak);
          }
        }}
        accessibilityLabel={t('trainingFlow.restGame.hint')}
        className="w-full items-center gap-2"
        style={{ minHeight: 48 }}
      >
        <View
          className="items-center justify-center gap-4"
          style={{ flexDirection: user?.handedness === 'left' ? 'row-reverse' : 'row' }}
        >
          <LoggyPose pose="benching" height={cramped ? 100 : 130} clock={clock} />
          <View className="items-center gap-2">
            <View style={{ width: box, height: box }}>
              {bands ? (
                <>
                  <View
                    style={[
                      bandRing(box, targetRadius, bands.good),
                      { borderColor: addOpacityToHex(theme.colors.accent.primary, 0.35) },
                    ]}
                  />
                  <View
                    style={[
                      bandRing(box, targetRadius, bands.perfect),
                      { borderColor: theme.colors.accent.primary },
                    ]}
                  />
                </>
              ) : null}
              <Animated.View
                style={[
                  centeredCircle(box, 2 * targetRadius + RING_BORDER),
                  { borderWidth: RING_BORDER, borderColor: theme.colors.text.primary },
                  closingStyle,
                ]}
              />
            </View>
            <Text className="font-semibold text-text-primary">
              {feedback ? t(RESULT_KEYS[feedback]) : ' '}
            </Text>
            <View className="items-center">
              <Text className="tabular-nums text-text-secondary">
                {t('trainingFlow.restGame.streak', { count: streak })}
              </Text>
              {highscore !== null ? (
                <Text className="tabular-nums text-text-secondary">
                  {t('trainingFlow.restGame.highscore', { count: highscore })}
                </Text>
              ) : null}
            </View>
          </View>
        </View>
        <Text className="text-text-secondary">{t('trainingFlow.restGame.hint')}</Text>
      </View>
    </GestureDetector>
  );
}
