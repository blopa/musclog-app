import { useEffect } from 'react';

import { runDatabaseBootSequence, stopDatabaseBootProgress } from '@/database/dbBootCoordinator';

export function useDatabaseBoot() {
  useEffect(() => {
    let cancelled = false;

    void runDatabaseBootSequence(() => cancelled);

    return () => {
      cancelled = true;
      stopDatabaseBootProgress();
    };
  }, []);
}
