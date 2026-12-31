import { useQuery } from '@tanstack/react-query';

import { useCloudAccount } from '@/hooks/useCloudAccount';
import type { CloudAccount } from '@/utils/cloud/apiContract';
import { connectionKeys } from '@/utils/cloudConnections';

jest.mock('@tanstack/react-query', () => ({ useQuery: jest.fn() }));
jest.mock('@/services/cloud/cloudAccount', () => ({
  loadCloudAccount: jest.fn(),
  loadCloudStatus: jest.fn(),
}));

const account = (...connectedAt: number[]) =>
  ({
    assistants: connectedAt.map((at) => ({ id: 'claude', connected_at: at })),
  }) as CloudAccount;

const pollingFor = (awaitedSince: string[] | null, data: CloudAccount) => {
  useCloudAccount(true, awaitedSince);
  const [{ refetchInterval }] = jest.mocked(useQuery).mock.lastCall as any;

  return refetchInterval({ state: { data } });
};

describe('useCloudAccount', () => {
  it('asks again and again only while a new connection is awaited', () => {
    expect(pollingFor(null, account(1))).toBe(false);
    expect(pollingFor(connectionKeys(account(1)), account(1))).toBe(5_000);
  });

  it('stops asking once an app has connected, also one that was connected before', () => {
    expect(pollingFor(connectionKeys(account(1)), account(2))).toBe(false);
  });
});
