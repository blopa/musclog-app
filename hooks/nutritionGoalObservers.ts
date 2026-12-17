import { Q } from '@nozbe/watermelondb';

import { database } from '@/database';
import {
  localDayClosedRangeMaxMs,
  localDayKeyPlusCalendarDays,
  localDayStartMs,
} from '@/utils/calendarDate';
import { HISTORICAL_NUTRITION_LOOKBACK_DAYS } from '@/utils/historicalNutritionParams';

export type Unsubscribe = () => void;

function latestMetricQuery(type: string, asOfMetricMaxMs: number) {
  return database
    .get('user_metrics')
    .query(
      Q.where('type', type),
      Q.where('date', Q.lte(asOfMetricMaxMs)),
      Q.where('deleted_at', Q.eq(null)),
      Q.sortBy('date', Q.desc),
      Q.sortBy('updated_at', Q.desc),
      Q.take(1)
    );
}

export function subscribeToDynamicTargetInputs(asOfDay: Date, onChange: () => void): Unsubscribe {
  const asOfDayMs = localDayStartMs(asOfDay);
  const asOfMetricMaxMs = localDayClosedRangeMaxMs(asOfDay);
  const historyStartMs = localDayKeyPlusCalendarDays(
    asOfDayMs,
    -HISTORICAL_NUTRITION_LOOKBACK_DAYS
  );

  const queries = [
    latestMetricQuery('height', asOfMetricMaxMs),
    latestMetricQuery('weight', asOfMetricMaxMs),
    latestMetricQuery('body_fat', asOfMetricMaxMs),
    database
      .get('user_metrics')
      .query(
        Q.where('type', Q.oneOf(['weight', 'body_fat'])),
        Q.where('date', Q.gte(historyStartMs)),
        Q.where('date', Q.lte(asOfMetricMaxMs)),
        Q.where('deleted_at', Q.eq(null))
      ),
    database
      .get('nutrition_logs')
      .query(
        Q.where('date', Q.gte(historyStartMs)),
        Q.where('date', Q.lte(asOfDayMs)),
        Q.where('deleted_at', Q.eq(null))
      ),
  ];

  const subscriptions = queries.map((query) => query.observe().subscribe({ next: onChange }));

  return () => subscriptions.forEach((subscription) => subscription.unsubscribe());
}

export function subscribeToTargetPeriods(onChange: () => void): Unsubscribe {
  const subscription = database
    .get('nutrition_target_periods')
    .query(Q.where('deleted_at', Q.eq(null)))
    .observeWithColumns([
      'effective_from',
      'effective_until',
      'total_calories',
      'protein',
      'carbs',
      'fats',
      'fiber',
    ])
    .subscribe({ next: onChange });

  return () => subscription.unsubscribe();
}
