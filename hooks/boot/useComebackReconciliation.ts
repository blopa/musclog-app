import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useLocalToday } from '@/hooks/useLocalToday';
import { refreshComebackProgress } from '@/services/comebackRefresh';

const refresh = () => refreshComebackProgress('useComebackReconciliation');

export function useComebackReconciliation() {
  const today = useLocalToday();

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        refresh();
      }
    });

    return () => subscription.remove();
  }, [today]);
}
