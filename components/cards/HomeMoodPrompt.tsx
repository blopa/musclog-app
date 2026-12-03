import { CheckCircle } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Button } from '@/components/theme/Button';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useOnChange } from '@/hooks/useOnChange';
import { useSettings } from '@/hooks/useSettings';
import { useTodayMood } from '@/hooks/useTodayMood';
import { localDayStartMs } from '@/utils/calendarDate';
import { showSnackbar } from '@/utils/snackbarService';
import { getCurrentTimezone } from '@/utils/timezone';

import { MoodSelectorCard } from './MoodSelectorCard';

type HomeMoodPromptProps = {
  onVisibilityChange?: (isVisible: boolean) => void;
};

export function HomeMoodPrompt({ onVisibilityChange }: HomeMoodPromptProps) {
  const { t } = useTranslation();
  const { showDailyMoodPrompt } = useSettings();
  const { hasMoodToday, isLoading } = useTodayMood();
  const [mood, setMood] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const opacity = useSharedValue(0);
  const height = useSharedValue(0);
  const marginBottom = useSharedValue(0);

  const MAX_HEIGHT = 450;

  const shouldBeVisible = !isLoading && showDailyMoodPrompt && !hasMoodToday && !isDismissed;
  const [isActuallyVisible, setIsActuallyVisible] = useState(shouldBeVisible);

  useOnChange(shouldBeVisible, (_previous, next) => {
    if (next) {
      setIsActuallyVisible(true);
    }
  });

  useEffect(() => {
    if (shouldBeVisible) {
      opacity.value = withTiming(1, { duration: 400 });
      height.value = withSpring(MAX_HEIGHT, { damping: 20, stiffness: 90 });
      marginBottom.value = withTiming(24, { duration: 400 });
    } else {
      opacity.value = withTiming(0, { duration: 300 });
      height.value = withTiming(0, { duration: 500 }, (finished) => {
        if (finished) {
          scheduleOnRN(setIsActuallyVisible, false);
        }
      });
      marginBottom.value = withTiming(0, { duration: 500 });
    }
  }, [shouldBeVisible, opacity, height, marginBottom]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    maxHeight: height.value,
    marginBottom: marginBottom.value,
    overflow: 'hidden',
  }));

  useEffect(() => {
    // eslint-disable-next-line react-you-might-not-need-an-effect/no-pass-live-state-to-parent -- the parent (app/app/(tabs)/index.tsx) owns the visibility state and only the prompt knows when its animation has finished; lifting it changes the public props API
    onVisibilityChange?.(isActuallyVisible);
  }, [isActuallyVisible, onVisibilityChange]);

  if (!isActuallyVisible && (isLoading || !showDailyMoodPrompt || hasMoodToday)) {
    return null;
  }

  const performSave = async () => {
    if (mood === null) {
      return;
    }

    try {
      const dateTimestamp = localDayStartMs(new Date());
      const timezone = getCurrentTimezone();

      await UserMetricService.createMetric({
        type: 'mood',
        value: mood,
        date: dateTimestamp,
        timezone,
      });

      showSnackbar('success', t('bodyMetrics.addEntry.saveSuccess'));
    } catch (error) {
      console.error('Error saving mood from home screen:', error);
      showSnackbar('error', t('bodyMetrics.addEntry.errorSaving'));
      setIsSaving(false);
      setIsDismissed(false);
    }
  };

  const handleSave = () => {
    if (mood === null) {
      return;
    }

    setIsSaving(true);
    setIsDismissed(true);
    setTimeout(performSave, 50);
  };

  return (
    <Animated.View style={animatedStyle}>
      <MoodSelectorCard compact value={mood ?? 2} onChange={(val) => setMood(val)} />
      {mood !== null ? (
        <View className="mt-3">
          <Button
            label={t('bodyMetrics.addEntry.saveEntry')}
            onPress={handleSave}
            icon={CheckCircle}
            iconPosition="right"
            variant="accent"
            size="sm"
            width="full"
            loading={isSaving}
            disabled={isSaving}
          />
        </View>
      ) : null}
    </Animated.View>
  );
}
