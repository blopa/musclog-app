import { Q } from '@nozbe/watermelondb';
import { useEffect, useMemo, useState } from 'react';

import { FRESH_START_STATE_SETTING_TYPE } from '@/constants/settings';
import { database } from '@/database/database-instance';
import type Setting from '@/database/models/Setting';
import { parseFreshStartState } from '@/utils/freshStart/state';
import type { FreshStartState } from '@/utils/freshStart/types';
import { handleError } from '@/utils/handleError';

export type UseFreshStartStateResult = { state: FreshStartState; isLoading: boolean };

export function useFreshStartState(): UseFreshStartStateResult {
  const [raw, setRaw] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const subscription = database
      .get<Setting>('settings')
      .query(Q.where('type', FRESH_START_STATE_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
      .observeWithColumns(['value'])
      .subscribe({
        next: (rows) => {
          const newest = rows.reduce<Setting | null>(
            (latest, row) => (latest === null || row.updatedAt > latest.updatedAt ? row : latest),
            null
          );
          setRaw(newest?.value ?? null);
          setIsLoading(false);
        },
        error: (error: Error) => {
          handleError(error, 'freshStart.observeState', { showSnackbar: false });
          setIsLoading(false);
        },
      });

    return () => subscription.unsubscribe();
  }, []);

  const state = useMemo(() => parseFreshStartState(raw), [raw]);

  return useMemo(() => ({ state, isLoading }), [state, isLoading]);
}
