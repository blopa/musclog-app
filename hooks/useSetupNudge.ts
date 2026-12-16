import { useCallback } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { ActivityRepository } from '@/database/repositories/ActivityRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { useNeedsSetup } from '@/hooks/useNeedsSetup';
import { useTableQuery } from '@/hooks/useTableQuery';
import { inBackground } from '@/utils/inBackground';
import { pickSetupNudge, type SetupNudgeTrigger, trackedSetupNudges } from '@/utils/setupNudge';

const TABLES = ['nutrition_logs', 'workout_logs', 'fasted_days', 'settings'];

async function dismissTrackedSetupNudges() {
  const [activity, dismissed] = await Promise.all([
    ActivityRepository.lastActivity(),
    SettingsService.get(SETTINGS.setupNudgesDismissed),
  ]);

  await SettingsService.set(SETTINGS.setupNudgesDismissed, [
    ...new Set([...dismissed, ...trackedSetupNudges(activity)]),
  ]);
}

export function useSetupNudge(triggers: readonly SetupNudgeTrigger[]) {
  const { needsSetup, finishSetup } = useNeedsSetup();
  const { data: trigger } = useTableQuery<SetupNudgeTrigger | null>({
    tables: TABLES,
    load: async () => {
      const [activity, dismissed] = await Promise.all([
        ActivityRepository.lastActivity(),
        SettingsService.get(SETTINGS.setupNudgesDismissed),
      ]);

      return pickSetupNudge(triggers, activity, dismissed);
    },
    empty: null,
    scope: 'useSetupNudge',
    enabled: needsSetup,
  });

  const dismiss = useCallback(() => {
    inBackground(dismissTrackedSetupNudges(), 'useSetupNudge.dismiss');
  }, []);

  return { trigger, dismiss, finishSetup };
}
