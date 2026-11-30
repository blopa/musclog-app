import { useEffect, useRef, useState } from 'react';

import { database } from '@/database/database-instance';
import { handleError } from '@/utils/handleError';

type TableQueryOptions<T> = {
  tables: readonly string[];
  load: () => Promise<T>;
  empty: T;
  scope: string;
  key?: string;
  enabled?: boolean;
  debounceMs?: number;
};

export function useTableQuery<T>({
  tables,
  load,
  empty,
  scope,
  key = '',
  enabled = true,
  debounceMs = 0,
}: TableQueryOptions<T>): { data: T; isLoading: boolean } {
  const [data, setData] = useState<T>(empty);
  const [isLoading, setIsLoading] = useState(true);
  const latest = useRef({ load, empty, scope });
  const requestRef = useRef(0);
  const tablesKey = tables.join('|');

  useEffect(() => {
    latest.current = { load, empty, scope };
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const read = async () => {
      const request = ++requestRef.current;
      const isNewest = () => !cancelled && request === requestRef.current;

      try {
        const next = await latest.current.load();
        if (isNewest()) {
          setData(next);
        }
      } catch (error) {
        void handleError(error, latest.current.scope, { showSnackbar: false });
        if (isNewest()) {
          setData(latest.current.empty);
        }
      } finally {
        if (isNewest()) {
          setIsLoading(false);
        }
      }
    };

    const schedule = (delayMs: number) => {
      if (timer) {
        clearTimeout(timer);
      }

      timer = setTimeout(() => {
        timer = undefined;
        void read();
      }, delayMs);
    };

    schedule(0);
    const subscription = database
      .withChangesForTables(tablesKey.split('|'))
      .subscribe(() => schedule(debounceMs));

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();
    };
  }, [enabled, key, tablesKey, debounceMs]);

  if (!enabled) {
    return { data: empty, isLoading: false };
  }

  return { data, isLoading };
}
