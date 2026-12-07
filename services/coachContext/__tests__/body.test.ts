import { UserMetricService } from '@/database/services/UserMetricService';
import { retrieveBody } from '@/services/coachContext/body';
import type { RetrieveRequest } from '@/utils/coachContext/types';

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatest: jest.fn(), getLatestOnOrBefore: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { getUnits: jest.fn().mockResolvedValue('metric') },
}));

const NOW = new Date(2026, 11, 3, 18, 0, 0);
const WEEK_AGO = new Date(2026, 10, 26, 8).getTime();
const TODAY_MORNING = new Date(2026, 11, 3, 8).getTime();

const request: RetrieveRequest = {
  message: 'how is my body',
  language: 'en-US',
  now: NOW,
  units: 'metric',
  date: null,
  exercise: null,
  embedding: null,
  leavesDevice: false,
};

function metric(date: number, value: number, unit?: string) {
  return {
    id: `m-${date}-${value}`,
    date,
    getDecrypted: jest.fn(async () => ({ value, unit, date })),
  };
}

const getLatest = UserMetricService.getLatest as jest.Mock;
const getLatestOnOrBefore = UserMetricService.getLatestOnOrBefore as jest.Mock;

const LATEST_BY_TYPE: Record<string, ReturnType<typeof metric> | null> = {};

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(LATEST_BY_TYPE)) {
    delete LATEST_BY_TYPE[key];
  }
  getLatest.mockImplementation(async (type: string) => LATEST_BY_TYPE[type] ?? null);
  getLatestOnOrBefore.mockResolvedValue(null);
});

describe('retrieveBody', () => {
  it('returns null when there are no body readings', async () => {
    await expect(retrieveBody(request)).resolves.toBeNull();
  });

  it('keeps measurements and body fat even if the person never logged weight', async () => {
    LATEST_BY_TYPE.waist = metric(TODAY_MORNING, 84, 'cm');
    LATEST_BY_TYPE.body_fat = metric(TODAY_MORNING, 15.2);

    const block = await retrieveBody(request);

    expect(block?.short).toContain('- Waist: 84 cm; Body fat: 15.2%.');
    expect(block?.long).toContain('- Waist: 84 cm, measured 2026-12-03 Thu.');
    expect(block?.long).toContain('- Body fat: 15.2%, logged 2026-12-03 Thu.');
  });

  it('short form keeps weight, trend and compact readings', async () => {
    LATEST_BY_TYPE.weight = metric(TODAY_MORNING, 82.4, 'kg');
    LATEST_BY_TYPE.waist = metric(TODAY_MORNING, 84, 'cm');
    LATEST_BY_TYPE.body_fat = metric(TODAY_MORNING, 15.2);
    getLatestOnOrBefore.mockImplementation(async (type: string) =>
      type === 'weight' ? metric(WEEK_AGO - 14 * 86400000, 83.6, 'kg') : null
    );

    const block = await retrieveBody(request);

    expect(block?.short).toContain('- Latest weight: 82.4 kg, weighed 2026-12-03 Thu.');
    expect(block?.short).toContain('- Waist: 84 cm; Body fat: 15.2%.');
  });

  it('long form adds the latest measurements and body fat, one read each', async () => {
    LATEST_BY_TYPE.weight = metric(TODAY_MORNING, 82.4, 'kg');
    LATEST_BY_TYPE.waist = metric(TODAY_MORNING, 84, 'cm');
    LATEST_BY_TYPE.body_fat = metric(TODAY_MORNING, 15.2);

    const block = await retrieveBody(request);

    expect(block?.long).toContain('- Waist: 84 cm, measured 2026-12-03 Thu.');
    expect(block?.long).toContain('- Body fat: 15.2%, logged 2026-12-03 Thu.');
    expect(LATEST_BY_TYPE.waist && getLatest).toHaveBeenCalledWith('waist');
  });

  it('keeps the other readings when one read fails', async () => {
    LATEST_BY_TYPE.weight = metric(TODAY_MORNING, 82.4, 'kg');
    getLatest.mockImplementation(async (type: string) => {
      if (type === 'waist') {
        throw new Error('decrypt failed');
      }

      return LATEST_BY_TYPE[type] ?? null;
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    const block = await retrieveBody(request);

    expect(block?.short).toContain('Latest weight: 82.4 kg');
    warn.mockRestore();
  });
});
