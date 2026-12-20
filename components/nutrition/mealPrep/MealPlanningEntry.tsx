import { CookingPot } from 'lucide-react-native';

import { ListRow } from '@/components/theme/ListRow';

import { type PrepState, TODAY, useMealPrepState, usePrepFormat } from './mealPrepUi';

function summaryOf(
  state: PrepState,
  t: ReturnType<typeof usePrepFormat>['t'],
  num: (n: number) => string
) {
  const today = TODAY();
  const plannedToday = state.reservations.filter(
    (item) => item.status === 'planned' && item.date === today
  ).length;
  const batches = state.batches.filter((batch) => !batch.closed && batch.remaining > 0).length;
  const parts = [
    plannedToday > 0
      ? t('meals.prep.entryPlannedToday', { count: plannedToday, amount: num(plannedToday) })
      : '',
    batches > 0 ? t('meals.prep.entryBatches', { count: batches, amount: num(batches) }) : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : t('meals.prep.planningDescription');
}

export function MealPlanningEntry({ onPress, state }: { onPress: () => void; state?: PrepState }) {
  const { t, num } = usePrepFormat();
  const own = useMealPrepState(state === undefined);
  return (
    <ListRow
      variant="card"
      icon={CookingPot}
      title={t('meals.prep.planningTitle')}
      subtitle={summaryOf(state ?? own.state, t, num)}
      onPress={onPress}
      testID="meal-planning-entry"
    />
  );
}
