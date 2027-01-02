import type User from '@/database/models/User';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';

import { getUserDetailsPrompt } from '../prompts';
import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatest: jest.fn() },
}));

const mockGetLatest = UserMetricService.getLatest as jest.Mock;

const weightMetric = (value: number, unit: string) => ({
  getDecrypted: jest.fn(async () => ({ value, unit })),
});

const userWith = (fields: Partial<User>) => fields as unknown as User;

beforeEach(() => {
  jest.clearAllMocks();
  (SettingsService.get as jest.Mock).mockImplementation(settingsGetMock({ units: 'metric' }));
  mockGetLatest.mockResolvedValue(null);
});

describe('getUserDetailsPrompt', () => {
  it('keeps the eating phase and logged weight when there is no user row', async () => {
    mockGetLatest.mockImplementation(async (type: string) =>
      type === 'weight' ? weightMetric(80, 'kg') : null
    );

    const prompt = await getUserDetailsPrompt(null, 'cutting');

    expect(prompt).toContain('is currently cutting');
    expect(prompt).toContain('current weight is 80 kg');
    expect(prompt).not.toContain('not available');
  });

  it('returns an empty string when there is no user, phase or metric', async () => {
    await expect(getUserDetailsPrompt(null)).resolves.toBe('');
    await expect(getUserDetailsPrompt(userWith({}))).resolves.toBe('');
  });

  it('sends no age for an implausible birthday', async () => {
    const twoYearsAgo = Date.now() - 2 * 365 * MS_PER_SOLAR_DAY;

    const prompt = await getUserDetailsPrompt(
      userWith({ dateOfBirth: twoYearsAgo, gender: 'female' })
    );

    expect(prompt).toContain('female');
    expect(prompt).not.toContain('years old');
  });

  it('sends the age for a plausible birthday', async () => {
    const thirtyYearsAgo = Date.now() - 30 * 365 * MS_PER_SOLAR_DAY;

    const prompt = await getUserDetailsPrompt(userWith({ dateOfBirth: thirtyYearsAgo }));

    expect(prompt).toMatch(/\d+ years old/);
  });
});
