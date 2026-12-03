import { useEffect, useState } from 'react';

import { WorkoutService } from '@/database/services/WorkoutService';

export function useTemplateHasSessions(templateId: string | undefined, enabled: boolean): boolean {
  const [result, setResult] = useState<{ templateId: string; hasSessions: boolean } | null>(null);

  useEffect(() => {
    if (!enabled || !templateId) {
      return;
    }

    let live = true;
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    WorkoutService.hasCompletedSessions(templateId)
      .catch(() => false)
      .then((hasSessions) => {
        if (live) {
          setResult({ templateId, hasSessions });
        }
      });

    return () => {
      live = false;
    };
  }, [enabled, templateId]);

  return !!templateId && result?.templateId === templateId && result.hasSessions;
}
