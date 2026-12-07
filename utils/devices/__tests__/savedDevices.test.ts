import { sortByLastUsed } from '@/utils/devices/savedDevices';

type Device = { name: string; createdAt: number; lastConnectedAt?: number | null };

describe('sortByLastUsed', () => {
  it('puts the most recently used device first', () => {
    const sorted = sortByLastUsed<Device>([
      { name: 'old', createdAt: 1, lastConnectedAt: 100 },
      { name: 'recent', createdAt: 2, lastConnectedAt: 300 },
      { name: 'middle', createdAt: 3, lastConnectedAt: 200 },
    ]);
    expect(sorted.map((d) => d.name)).toEqual(['recent', 'middle', 'old']);
  });

  it('puts never-used devices last, newest createdAt first', () => {
    const sorted = sortByLastUsed<Device>([
      { name: 'never-old', createdAt: 1, lastConnectedAt: null },
      { name: 'used', createdAt: 5, lastConnectedAt: 50 },
      { name: 'undefined-new', createdAt: 9 },
      { name: 'never-mid', createdAt: 4, lastConnectedAt: null },
    ]);
    expect(sorted.map((d) => d.name)).toEqual(['used', 'undefined-new', 'never-mid', 'never-old']);
  });

  it('does not mutate the input', () => {
    const input: Device[] = [
      { name: 'a', createdAt: 1, lastConnectedAt: 1 },
      { name: 'b', createdAt: 2, lastConnectedAt: 2 },
    ];
    sortByLastUsed(input);
    expect(input.map((d) => d.name)).toEqual(['a', 'b']);
  });
});
