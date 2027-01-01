import { useQuery } from '@tanstack/react-query';

import { loadCloudAccount, loadCloudStatus } from '@/services/cloud/cloudAccount';

export const useCloudStatus = (enabled: boolean) =>
  useQuery({
    queryKey: ['cloud', 'status'],
    queryFn: ({ signal }) => loadCloudStatus(signal),
    enabled,
    retry: false,
  });

export const useCloudAccount = (enabled: boolean, pollMs: number | false = false) =>
  useQuery({
    queryKey: ['cloud', 'account'],
    queryFn: ({ signal }) => loadCloudAccount(signal),
    enabled,
    retry: false,
    gcTime: 0,
    refetchInterval: pollMs,
  });
