import { handleError } from '@/utils/handleError';

import { Flame } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { InfoCard } from '@/components/cards/InfoCard';
import { useWorkoutFueling } from '@/hooks/useWorkoutFueling';
import { getDismissedInsights, setInsightDismissed } from '@/utils/activeWorkoutStorage';

export function WorkoutSessionInsights({ logId, startedAt }: { logId: string; startedAt: number }) {
  const { t } = useTranslation();
  const fueling = useWorkoutFueling(startedAt);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    let live = true;
    void Promise.resolve(
      getDismissedInsights(logId).then((value) => {
        if (live) {
          setDismissed(!!value.fueling);
        }
      })
    ).catch((error: unknown) => {
      void handleError(error, 'WorkoutSessionInsights.getDismissedInsights', {
        showSnackbar: false,
      });
    });
    return () => {
      live = false;
    };
  }, [logId]);

  const dismiss = async () => {
    await setInsightDismissed(logId, 'fueling');
    setDismissed(true);
  };

  if (fueling.status === 'loading' || dismissed) {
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
