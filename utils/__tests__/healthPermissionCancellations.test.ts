const mockStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItem: jest.fn(async (key: string, value: string) => {
    mockStore.set(key, value);
  }),
  removeItem: jest.fn(async (key: string) => {
    mockStore.delete(key);
  }),
}));

import {
  countsAsDismissal,
  getPermissionDismissals,
  isPermissionPromptLocked,
  PERMISSION_DISMISSALS_BEFORE_LOCKOUT,
  recordPermissionOutcome,
  resetPermissionDismissals,
} from '@/utils/healthPermissionCancellations';

describe('healthPermissionCancellations', () => {
  beforeEach(() => {
    mockStore.clear();
  });

  it('counts a request with denied types and no newly granted types as a dismissal', () => {
    expect(countsAsDismissal({ grantedBefore: 0, grantedAfter: 0, deniedAfter: 3 })).toBe(true);
    expect(countsAsDismissal({ grantedBefore: 2, grantedAfter: 2, deniedAfter: 1 })).toBe(true);
    expect(countsAsDismissal({ grantedBefore: 0, grantedAfter: 1, deniedAfter: 2 })).toBe(false);
    expect(countsAsDismissal({ grantedBefore: 0, grantedAfter: 3, deniedAfter: 0 })).toBe(false);
  });

  it('locks after two consecutive dismissals and resets when access is gained or reset', async () => {
    expect(await getPermissionDismissals()).toBe(0);

    const first = await recordPermissionOutcome({
      grantedBefore: 0,
      grantedAfter: 0,
      deniedAfter: 4,
    });
    expect(first).toBe(1);
    expect(isPermissionPromptLocked(first)).toBe(false);

    const second = await recordPermissionOutcome({
      grantedBefore: 0,
      grantedAfter: 0,
      deniedAfter: 4,
    });
    expect(second).toBe(PERMISSION_DISMISSALS_BEFORE_LOCKOUT);
    expect(isPermissionPromptLocked(second)).toBe(true);
    expect(await getPermissionDismissals()).toBe(2);

    const afterGrant = await recordPermissionOutcome({
      grantedBefore: 0,
      grantedAfter: 2,
      deniedAfter: 2,
    });
    expect(afterGrant).toBe(0);
    expect(await getPermissionDismissals()).toBe(0);

    await recordPermissionOutcome({ grantedBefore: 0, grantedAfter: 0, deniedAfter: 1 });
    await resetPermissionDismissals();
    expect(await getPermissionDismissals()).toBe(0);
  });
});
