import { useEffect, useSyncExternalStore } from 'react';

import {
  getRestGameHighscore,
  loadRestGameHighscore,
  subscribeRestGameHighscore,
} from '@/services/restGameHighscore';

export function useRestGameHighscore(): number | null {
  useEffect(() => {
    void loadRestGameHighscore();
  }, []);

  return useSyncExternalStore(
    subscribeRestGameHighscore,
    getRestGameHighscore,
    getRestGameHighscore
  );
}
