jest.mock('@/services/guestUsername', () => ({ initialUsername: async () => 'Guest' }));

import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import type UserMetric from '@/database/models/UserMetric';
import { UserService } from '@/database/services/UserService';
import { readQuickSetupData, saveQuickBodyProfile } from '@/services/quickSetup';

const HEALTH_SOURCE = { weightKg: 72, heightCm: 178, weightMeasuredAtMs: 1 };

const typed = (value: number) => ({ value, date: Date.now() });

const fromHealth = (value: number, externalId: string) => ({
  value,
  date: Date.now() - 3 * 24 * 60 * 60 * 1000,
  externalId,
});

async function liveMetrics(type: string) {
  const rows = await database.get<UserMetric>('user_metrics').query().fetch();

  return Promise.all(
    rows.filter((row) => row.type === type && !row.deletedAt).map((row) => row.getDecrypted())
  );
}

beforeEach(() => {
  Object.assign(UserService, {
    initializeUser: jest.fn(async () => undefined),
    updateUserProfile: jest.fn(async () => undefined),
  });
});

describe('saveQuickBodyProfile', () => {
  it('keeps one weigh-in for the day when a typed weight is saved again', async () => {
    await saveQuickBodyProfile({ weight: typed(72), height: typed(178) }, { buildPlan: false });
    await saveQuickBodyProfile({ weight: typed(74) }, { buildPlan: false });

    const weights = await liveMetrics('weight');
    expect(weights.map((metric) => metric.value)).toEqual([74]);
  });

  it('stores a Health record once however often it is saved', async () => {
    const input = { weight: fromHealth(72, 'hc-w'), height: fromHealth(178, 'hc-h') };

    await saveQuickBodyProfile(input, { buildPlan: false });
    await saveQuickBodyProfile(input, { buildPlan: false });

    expect(await liveMetrics('weight')).toHaveLength(1);
    expect(await liveMetrics('height')).toHaveLength(1);
  });

  it('keeps the Health source while no body value changes', async () => {
    await saveQuickBodyProfile(
      {
        weight: fromHealth(72, 'hc-w'),
        height: fromHealth(178, 'hc-h'),
        healthSource: HEALTH_SOURCE,
      },
      { buildPlan: false }
    );
    await saveQuickBodyProfile({}, { buildPlan: false });

    expect((await readQuickSetupData()).healthSource).toEqual(HEALTH_SOURCE);
  });

  it('drops the Health source once a typed value replaces it', async () => {
    await saveQuickBodyProfile(
      {
        weight: fromHealth(72, 'hc-w'),
        height: fromHealth(178, 'hc-h'),
        healthSource: HEALTH_SOURCE,
      },
      { buildPlan: false }
    );
    await saveQuickBodyProfile({ weight: typed(74) }, { buildPlan: false });

    expect((await readQuickSetupData()).healthSource).toBeUndefined();
  });
});
