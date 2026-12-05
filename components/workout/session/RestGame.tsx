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

import { LoggyPose } from '@/components/LoggyPose';
import { LOGGY_POSES } from '@/components/loggy/animated/loggyPoses';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  advance,
  benchClockMs,
  createRound,
  press,
  ringScale,
  type Result,
  type GameState,
} from '@/utils/restGame/restGameEngine';

const animation = LOGGY_POSES.benching.animation;
const frames = animation.layers.barbell.frames;
const segments = {
  downEnd: frames[8].at * animation.loopMs,
  holdEnd: frames[9].at * animation.loopMs,
  upEnd: frames[17].at * animation.loopMs,
};

export function RestGame() {
  const { t } = useTranslation();
  const theme = useTheme();
  const cramped = useIsCramped();
  const { restTimerHaptics } = useSettings();
  const [feedback, setFeedback] = useState<Result | null>(null);
  const [streak, setStreak] = useState(0);
  const state = useSharedValue<GameState | null>(null);
  const clock = useSharedValue(0);
  const scale = useSharedValue(0);
  const report = (result: Result | null, count: number) => {
    setFeedback(result);
    setStreak(count);
    if (result && result !== 'miss' && restTimerHaptics) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };
  useFrameCallback(() => {
    const now = Date.now();
    const previous = state.value;
    if (!previous) {
      state.value = createRound(now, Math.random(), Math.random());
      return;
    }
    const next = advance(previous, now, Math.random(), Math.random());
    state.value = next;
    clock.value = benchClockMs(next, now, segments);
    scale.value = ringScale(next, now);
    if (previous.result !== next.result) scheduleOnRN(report, next.result, next.streak);
  });
  const handleTap = useCallback(() => {
    'worklet';
    const previous = state.value;
    if (!previous) return;
    const next = press(previous, Date.now());
    state.set(next);
    if (previous.result !== next.result) scheduleOnRN(report, next.result, next.streak);
  }, [state, report]);
  const tap = Gesture.Tap().onBegin(handleTap);
  const ringStyle = useAnimatedStyle(() => ({
    opacity: scale.value ? 1 : 0,
    transform: [{ scale: scale.value }],
  }));
  return (
    <GestureDetector gesture={tap}>
      <View
        accessibilityRole="button"
        accessible
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => {
          const previous = state.value;
          if (!previous) return;
          const next = press(previous, Date.now());
          state.set(next);
          if (previous.result !== next.result) report(next.result, next.streak);
        }}
        accessibilityLabel={t('trainingFlow.restGame.hint')}
        className="w-full items-center"
        style={{ minHeight: 48 }}
      >
        <View className="flex-row items-center justify-center gap-4">
          <LoggyPose pose="benching" height={cramped ? 100 : 130} clock={clock} />
          <View className="items-center gap-2">
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                borderWidth: 2,
                borderColor: theme.colors.accent.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    borderWidth: 2,
                    borderColor: theme.colors.text.primary,
                  },
                  ringStyle,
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
