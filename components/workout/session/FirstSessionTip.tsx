import AsyncStorage from '@react-native-async-storage/async-storage';
import { Lightbulb } from 'lucide-react-native';
import { TextButton } from 'platework/src/components/TextButton';
import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { WORKOUT_FIRST_TIP_SEEN } from '@/constants/misc';
import { WorkoutService } from '@/database/services/WorkoutService';
import { useTheme } from '@/hooks/useTheme';

export function FirstSessionTip({ view }: { view: 'inline' | 'guided' }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const infoInk = useSkinInk('info');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        if ((await AsyncStorage.getItem(WORKOUT_FIRST_TIP_SEEN)) === 'true') {
          return;
        }

        if ((await WorkoutService.getCompletedWorkoutCount()) > 0) {
          await AsyncStorage.setItem(WORKOUT_FIRST_TIP_SEEN, 'true');
          return;
        }

        if (!cancelled) {
          setVisible(true);
        }
      } catch {}
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!visible) {
    return null;
  }

  const dismiss = () => {
    setVisible(false);
    AsyncStorage.setItem(WORKOUT_FIRST_TIP_SEEN, 'true').catch(() => undefined);
  };

  return (
    <SkinBox
      tone="info"
      className="mb-3 gap-2 p-4"
      style={{
        backgroundColor: theme.colors.background.cardElevated,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border.accent,
      }}
    >
      <View className="flex-row items-center gap-2">
        <Lightbulb size={16} color={infoInk ?? theme.colors.accent.primary} />
        <Text
          className="font-semibold"
          style={{
            color: infoInk ?? theme.colors.text.primary,
            fontSize: theme.typography.fontSize.sm,
          }}
        >
          {t('workoutSession.firstTip.title')}
        </Text>
      </View>
      <Text
        style={{
          color: infoInk ?? theme.colors.text.secondary,
          fontSize: theme.typography.fontSize.sm,
        }}
      >
        {t(view === 'inline' ? 'workoutSession.firstTip.inline' : 'workoutSession.firstTip.guided')}
      </Text>
      <Text
        style={{
          color: infoInk ?? theme.colors.text.secondary,
          fontSize: theme.typography.fontSize.sm,
        }}
      >
        {t('workoutSession.firstTip.common')}
      </Text>
      <View className="items-end">
        <TextButton label={t('workoutSession.firstTip.dismiss')} onPress={dismiss} tone="accent" />
      </View>
    </SkinBox>
  );
}
