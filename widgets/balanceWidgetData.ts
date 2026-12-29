import {
  dietBalanceReading,
  trainingBalanceReading,
} from '@/components/progress/balance/balanceReadings';
import { SETTINGS } from '@/constants/settingDefinitions';
import type { BalanceScoreSource } from '@/constants/settings';
import type { TrackingFocus } from '@/constants/trackingFocus';
import { database } from '@/database/database-instance';
import { DietQualityService } from '@/database/services/DietQualityService';
import { SettingsService } from '@/database/services/SettingsService';
import { TrainingBalanceService } from '@/database/services/TrainingBalanceService';
import { isAreaLockProtected } from '@/utils/appLockState';
import {
  BALANCE_SCORE_TABLES,
  belongsOnBalanceCard,
  enabledBalanceScores,
  hasDietBalanceData,
  hasTrainingBalanceData,
  unlockedBalanceScores,
} from '@/utils/balanceScores';
import { localCalendarDayPlusDays, MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { nutritionRules } from '@/utils/rules/nutrition';
import { trainingRules } from '@/utils/rules/training';

import type { BalanceWidgetEntry } from './balanceWidgetSnapshot';

export const BALANCE_WIDGET_DEBOUNCE_MS = 500;

type BalanceLoader = (
  now: Date,
  trackingFocus: TrackingFocus
) => Promise<BalanceWidgetEntry | null>;

const LOADERS: Record<BalanceScoreSource, BalanceLoader> = {
  training: async (now, trackingFocus) => {
    const { summary, lastSessionAt } = await TrainingBalanceService.load(now.getTime());
    if (
      summary.status === 'hidden' ||
      !belongsOnBalanceCard('training', trackingFocus, hasTrainingBalanceData(summary))
    ) {
      return null;
    }

    const { recentDays } = trainingRules.trainingBalance;
    const agesFrom = summary.status === 'easing' ? now.getTime() : (lastSessionAt ?? now.getTime());

    return {
      source: 'training',
      reading: trainingBalanceReading(summary),
      expiresAt: agesFrom + recentDays * MS_PER_SOLAR_DAY,
    };
  },
  diet: async (now, trackingFocus) => {
    const { current } = await DietQualityService.loadComparison(now);
    if (!belongsOnBalanceCard('diet', trackingFocus, hasDietBalanceData(current))) {
      return null;
    }

    const { windowDays, minEligibleDays } = nutritionRules.dietQuality;

    return {
      source: 'diet',
      reading: dietBalanceReading(current),
      expiresAt: localCalendarDayPlusDays(now, windowDays - minEligibleDays + 1).getTime(),
    };
  },
};

export async function loadBalanceWidgetEntries(now: Date): Promise<BalanceWidgetEntry[]> {
  const [showTrainingBalance, showDietBalance, trackingFocus, isIntakeHidden, lockScopes] =
    await Promise.all([
      SettingsService.get(SETTINGS.showTrainingBalance),
      SettingsService.get(SETTINGS.showDietBalance),
      SettingsService.get(SETTINGS.trackingFocus),
      SettingsService.get(SETTINGS.intuitiveEatingMode),
      SettingsService.get(SETTINGS.appLockScopes),
    ]);
  const sources = unlockedBalanceScores(
    enabledBalanceScores({ showTrainingBalance, showDietBalance, isIntakeHidden }),
    (area) => isAreaLockProtected(lockScopes, area)
  );
  const entries = await Promise.all(
    sources.map(async (source) => {
      try {
        return await LOADERS[source](now, trackingFocus);
      } catch (error) {
        handleError(error, `widgets.balance.${source}`, { showSnackbar: false });

        return null;
      }
    })
  );

  return entries.filter((entry) => entry !== null);
}

export function subscribeToBalanceChanges(listener: () => void): () => void {
  const tables = [
    ...new Set([...BALANCE_SCORE_TABLES.training, ...BALANCE_SCORE_TABLES.diet, 'settings']),
  ];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const subscription = database.withChangesForTables(tables).subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(listener, BALANCE_WIDGET_DEBOUNCE_MS);
  });

  return () => {
    clearTimeout(timer);
    subscription.unsubscribe();
  };
}
