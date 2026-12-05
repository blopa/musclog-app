import * as Haptics from 'expo-haptics';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { LOGGY_POSES } from '@/components/loggy/animated/loggyPoses';
import { LoggyPose } from '@/components/LoggyPose';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme.tokens';
import {
  advance,
  benchClockMs,
  createRound,
  type GameState,
  press,
  type Result,
  ringScale,
  zoneScales,
} from '@/utils/restGame/restGameEngine';

const animation = LOGGY_POSES.benching.animation;
const frames = animation.layers.barbell.frames;
const segments = {
  downEnd: frames[8].at * animation.loopMs,
  holdEnd: frames[9].at * animation.loopMs,
  upEnd: frames[17].at * animation.loopMs,
};

const RING_BORDER = 3;

function circle(size: number) {
  return {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    width: size,
    height: size,
    borderRadius: size / 2,
  };
}

export function RestGame() {
  const { t } = useTranslation();
  const theme = useTheme();
  const cramped = useIsCramped();
  const { restTimerHaptics } = useSettings();
  const [feedback, setFeedback] = useState<Result | null>(null);
  const [streak, setStreak] = useState(0);
  const state = useSharedValue<GameState | null>(null);
  const clock = useSharedValue(0);
  const closingScale = useSharedValue(0);
  const goodScale = useSharedValue(0);
  const perfectScale = useSharedValue(0);
  const size = cramped ? 104 : 128;

  const report = useCallback(
    (result: Result | null, count: number) => {
      setFeedback(result);
      setStreak(count);
      if (result && result !== 'miss' && restTimerHaptics) {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
    },
    [restTimerHaptics]
  );

  useFrameCallback(() => {
    const now = Date.now();
    const previous = state.value;
    if (!previous) {
      state.value = createRound(now, Math.random());
      return;
    }

    const next = advance(previous, now, Math.random());
    state.value = next;
    clock.value = benchClockMs(next, now, segments);
    closingScale.value = ringScale(next, now);
    const zones = zoneScales(next);
    const inRound = next.phase !== 'gap';
    goodScale.value = inRound ? zones.good : 0;
    perfectScale.value = inRound ? zones.perfect : 0;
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
    opacity: closingScale.value ? 1 : 0,
    transform: [{ scale: closingScale.value }],
  }));
  const goodStyle = useAnimatedStyle(() => ({ transform: [{ scale: goodScale.value }] }));
  const perfectStyle = useAnimatedStyle(() => ({ transform: [{ scale: perfectScale.value }] }));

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
        className="w-full items-center"
        style={{ minHeight: 48 }}
      >
        <View className="flex-row items-center justify-center gap-4">
          <LoggyPose pose="benching" height={cramped ? 100 : 130} clock={clock} />
          <View className="items-center gap-2">
            <View style={{ width: size, height: size }}>
              <Animated.View
                style={[
                  circle(size),
                  { backgroundColor: addOpacityToHex(theme.colors.accent.primary, 0.18) },
                  goodStyle,
                ]}
              />
              <Animated.View
                style={[
                  circle(size),
                  { backgroundColor: addOpacityToHex(theme.colors.accent.primary, 0.45) },
                  perfectStyle,
                ]}
              />
              <View
                style={[
                  circle(size),
                  { borderWidth: RING_BORDER, borderColor: theme.colors.accent.primary },
                ]}
              />
              <Animated.View
                style={[
                  circle(size),
                  { borderWidth: RING_BORDER, borderColor: theme.colors.text.primary },
                  closingStyle,
                ]}
              />
            </View>
            <Text className="text-text-primary">
              {feedback ? t(`trainingFlow.restGame.${feedback}`) : ' '}
            </Text>
            <Text className="text-text-secondary">
              {t('trainingFlow.restGame.streak', { count: streak })}
            </Text>
          </View>
        </View>
        <Text className="text-text-secondary">{t('trainingFlow.restGame.hint')}</Text>
      </View>
    </GestureDetector>
  );
}
