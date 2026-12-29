import { Flame } from 'lucide-react-native';
import { InfoCard } from 'platework/src/components/InfoCard';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useWorkoutFueling } from '@/hooks/useWorkoutFueling';
import { getDismissedInsights, setInsightDismissed } from '@/utils/activeWorkoutStorage';
import { inBackground } from '@/utils/inBackground';

export function WorkoutSessionInsights({ logId, startedAt }: { logId: string; startedAt: number }) {
  const { t } = useTranslation();
  const fueling = useWorkoutFueling(startedAt);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    let live = true;
    inBackground(
      getDismissedInsights(logId).then((value) => {
        if (live) {
          setDismissed(!!value.fueling);
        }
      }),
      'WorkoutSessionInsights.getDismissedInsights'
    );
    return () => {
      live = false;
    };
  }, [logId]);

  const dismiss = async () => {
    await setInsightDismissed(logId, 'fueling');
    setDismissed(true);
  };

  if (fueling.status === 'loading' || fueling.status === 'unavailable' || dismissed) {
    return null;
  }

  return (
    <View className="gap-2 pb-4">
      <InfoCard
        variant={fueling.status === 'low' ? 'warning' : 'success'}
        icon={Flame}
        label={t('workoutSession.fuelingInsight')}
        message={t(
          fueling.status === 'low'
            ? 'workoutSession.lowFuelingMessage'
            : 'workoutSession.fullyFueledMessage',
          { carbs: Math.round(fueling.totalCarbs), hours: Math.round(fueling.windowHours) }
        )}
        onDismiss={() => void dismiss()}
      />
    </View>
  );
}
