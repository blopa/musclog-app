import { useQuery } from '@tanstack/react-query';

import { loadCloudAccount, loadCloudStatus } from '@/services/cloud/cloudAccount';
import { hasNewConnection } from '@/utils/cloudConnections';

const CONNECTION_POLL_MS = 5_000;

export const useCloudStatus = (enabled: boolean) =>
  useQuery({
    queryKey: ['cloud', 'status'],
    queryFn: ({ signal }) => loadCloudStatus(signal),
    enabled,
    retry: false,
  });

export const useCloudAccount = (enabled: boolean, awaitedSince: string[] | null) =>
  useQuery({
    queryKey: ['cloud', 'account'],
    queryFn: ({ signal }) => loadCloudAccount(signal),
    enabled,
    retry: false,
    gcTime: 0,
    refetchInterval: ({ state }) =>
      awaitedSince && !hasNewConnection(state.data, awaitedSince) ? CONNECTION_POLL_MS : false,
  });
