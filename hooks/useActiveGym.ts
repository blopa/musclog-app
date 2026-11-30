import { useMemo } from 'react';

import { useGyms } from '@/hooks/useGyms';
import { useSettings } from '@/hooks/useSettings';
import type { GymSnapshot } from '@/utils/gym';

export interface UseActiveGymResult {
  gym: GymSnapshot | null;
  gyms: GymSnapshot[];
  isLoading: boolean;
}

export function useActiveGym(): UseActiveGymResult {
  const { activeGymId } = useSettings();
  const { gyms, isLoading } = useGyms();

  const gym = useMemo(
    () => (activeGymId ? (gyms.find((candidate) => candidate.id === activeGymId) ?? null) : null),
    [activeGymId, gyms]
  );

  return useMemo(() => ({ gym, gyms, isLoading }), [gym, gyms, isLoading]);
}
