import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import type { FitnessDetails } from '@/types/fitnessDetails';
import {
  formatDateOfBirthFromTimestamp,
  loadFitnessDetailsInitialData,
  parseDobDisplayStringToPickerDate,
  parseDobStringToLocalDayStartMs,
  parseMmDdYyyyDateOfBirthToLocalDayStartMs,
  persistFitnessDetails,
  persistFitnessProfile,
} from '@/utils/fitnessProfilePersistence';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { setUnits: jest.fn(), get: jest.fn() },
}));

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: {
    createMetric: jest.fn(),
    getLatest: jest.fn(),
    getMetricsHistory: jest.fn(),
    updateMetric: jest.fn(),
  },
}));

jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn(), initializeUser: jest.fn() },
}));

const mockGetCurrentUser = UserService.getCurrentUser as jest.MockedFunction<any>;
const mockInitializeUser = UserService.initializeUser as jest.MockedFunction<any>;
const mockGetLatest = UserMetricService.getLatest as jest.MockedFunction<any>;
const mockGetMetricsHistory = UserMetricService.getMetricsHistory as jest.MockedFunction<any>;
const mockCreateMetric = UserMetricService.createMetric as jest.MockedFunction<any>;
const mockUpdateMetric = UserMetricService.updateMetric as jest.MockedFunction<any>;
const mockSetUnits = SettingsService.setUnits as jest.MockedFunction<any>;
const mockSettingsGet = SettingsService.get as jest.MockedFunction<any>;

const metric = (value: number, unit: string) => ({
  getDecrypted: jest.fn(async () => ({ value, unit })),
});

const details = (overrides: Partial<FitnessDetails> = {}): FitnessDetails => ({
  dob: '1990-06-15',
  units: 'metric',
  weight: '80',
  height: '180',
  weightGoal: 'maintain',
  fitnessGoal: 'general',
  activityLevel: 2,
  gender: 'male',
  experience: 'intermediate',
  ...(overrides as any),
});

describe('date-of-birth parsing and formatting', () => {
  it('formats a stored timestamp with the requested locale', () => {
    const ms = new Date(1990, 5, 15).getTime();

    expect(formatDateOfBirthFromTimestamp(ms, 'en-US')).toBe('6/15/1990');
    expect(formatDateOfBirthFromTimestamp(ms, 'de-DE')).toBe('15.6.1990');
  });

  it('parses the unambiguous yyyy-MM-dd form to local midnight', () => {
    const ms = parseDobStringToLocalDayStartMs('1990-06-15');
    const parsed = new Date(ms);

    expect([parsed.getFullYear(), parsed.getMonth(), parsed.getDate()]).toEqual([1990, 5, 15]);
    expect(parsed.getHours()).toBe(0);
  });

  it('parses the legacy MM/DD/YYYY form to local midnight', () => {
    const parsed = new Date(parseDobStringToLocalDayStartMs('06/15/1990'));

    expect([parsed.getFullYear(), parsed.getMonth(), parsed.getDate()]).toEqual([1990, 5, 15]);
    expect(parsed.getHours()).toBe(0);
  });

  it('tolerates surrounding whitespace', () => {
    expect(parseDobStringToLocalDayStartMs('  1990-06-15  ')).toBe(
      parseDobStringToLocalDayStartMs('1990-06-15')
    );
  });

  it('throws a explanatory error for a malformed date', () => {
    expect(() => parseMmDdYyyyDateOfBirthToLocalDayStartMs('15-06-1990')).toThrow(
      'Invalid date format. Please use MM/DD/YYYY'
    );
    expect(() => parseDobStringToLocalDayStartMs('')).toThrow('Invalid date format');
  });

  describe('parseDobDisplayStringToPickerDate', () => {
    it('accepts both the ISO and the legacy US form', () => {
      const iso = parseDobDisplayStringToPickerDate('1990-06-15');
      const us = parseDobDisplayStringToPickerDate('06/15/1990');

      expect(iso.getTime()).toBe(us.getTime());
      expect(iso.getHours()).toBe(0);
    });

    it('falls back to today (local midnight) for empty or unrecognised input', () => {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      expect(parseDobDisplayStringToPickerDate('').getTime()).toBe(todayStart.getTime());
      expect(parseDobDisplayStringToPickerDate('   ').getTime()).toBe(todayStart.getTime());
      expect(parseDobDisplayStringToPickerDate('nonsense').getTime()).toBe(todayStart.getTime());
    });
  });
});

describe('loadFitnessDetailsInitialData', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetLatest.mockResolvedValue(null);
  });

  it('falls back to 70 kg / 170 cm and a neutral profile when there is no user or metrics', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    await expect(loadFitnessDetailsInitialData('metric')).resolves.toEqual({
      dob: '',
      units: 'metric',
      weight: '70',
      height: '170',
      fatPercentage: undefined,
      weightGoal: 'maintain',
      fitnessGoal: 'general',
      activityLevel: 2,
      gender: 'other',
      experience: 'intermediate',
    });
  });

  it('converts stored metric values into the requested display units', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    mockGetLatest.mockImplementation(async (type: string) => {
      if (type === 'weight') return metric(80, 'kg');
      if (type === 'height') return metric(180, 'cm');
      return metric(18, '%');
    });

    const metricUnits = await loadFitnessDetailsInitialData('metric');
    expect(metricUnits.weight).toBe('80');
    expect(metricUnits.height).toBe('180');
    expect(metricUnits.fatPercentage).toBe(18);

    const imperial = await loadFitnessDetailsInitialData('imperial');
    expect(Number(imperial.weight)).toBeCloseTo(176.4, 1);
    expect(Number(imperial.height)).toBeCloseTo(70.87, 1);
  });

  it('normalizes legacy lbs/in stored units before converting for display', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    mockGetLatest.mockImplementation(async (type: string) => {
      if (type === 'weight') return metric(176.37, 'lbs');
      if (type === 'height') return metric(70.87, 'in');
      return null;
    });

    const result = await loadFitnessDetailsInitialData('metric');

    expect(Number(result.weight)).toBeCloseTo(80, 1);
    expect(Number(result.height)).toBeCloseTo(180, 1);
  });

  it('reads the profile fields from the current user and formats the DOB with the locale', async () => {
    mockGetCurrentUser.mockResolvedValue({
      dateOfBirth: new Date(1990, 5, 15).getTime(),
      getAge: () => 36,
      gender: 'female',
      fitnessGoal: 'strength',
      weightGoal: 'lose',
      activityLevel: 4,
      liftingExperience: 'advanced',
    });

    const result = await loadFitnessDetailsInitialData('metric', 'de-DE');

    expect(result.dob).toBe('15.6.1990');
    expect(result.gender).toBe('female');
    expect(result.fitnessGoal).toBe('strength');
    expect(result.weightGoal).toBe('lose');
    expect(result.activityLevel).toBe(4);
    expect(result.experience).toBe('advanced');
  });

  it('leaves the DOB blank when the user has no usable date of birth', async () => {
    mockGetCurrentUser.mockResolvedValue({
      dateOfBirth: null,
      getAge: () => 30,
      gender: 'other',
      fitnessGoal: 'general',
    });

    await expect(loadFitnessDetailsInitialData('metric')).resolves.toMatchObject({ dob: '' });
  });

  it('defaults a user’s missing weightGoal / activityLevel / experience', async () => {
    mockGetCurrentUser.mockResolvedValue({
      dateOfBirth: new Date(1990, 5, 15).getTime(),
      getAge: () => 36,
      gender: 'male',
      fitnessGoal: 'general',
      weightGoal: null,
      activityLevel: null,
      liftingExperience: null,
    });

    await expect(loadFitnessDetailsInitialData('metric')).resolves.toMatchObject({
      weightGoal: 'maintain',
      activityLevel: 2,
      experience: 'intermediate',
    });
  });
});

describe('persistFitnessDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetMetricsHistory.mockResolvedValue([]);
    mockGetCurrentUser.mockResolvedValue({ updateProfile: jest.fn() });
    mockInitializeUser.mockResolvedValue({ updateProfile: jest.fn() });
  });

  it('updates an existing user’s profile rather than creating a second one', async () => {
    const updateProfile = jest.fn();
    mockGetCurrentUser.mockResolvedValue({ updateProfile });

    await persistFitnessDetails(details());

    expect(mockInitializeUser).not.toHaveBeenCalled();
    expect(updateProfile).toHaveBeenCalledWith({
      dateOfBirth: parseDobStringToLocalDayStartMs('1990-06-15'),
      gender: 'male',
      fitnessGoal: 'general',
      weightGoal: 'maintain',
      activityLevel: 2,
      liftingExperience: 'intermediate',
    });
  });

  it('stores comma-decimal metric weight and height as kg and cm', async () => {
    await persistFitnessDetails(details({ weight: '70,5', height: '175,5' }));

    const created = mockCreateMetric.mock.calls.map(([arg]: any[]) => arg);
    const weight = created.find((m: any) => m.type === 'weight');
    const height = created.find((m: any) => m.type === 'height');

    expect(weight).toEqual(expect.objectContaining({ unit: 'kg', value: 70.5 }));
    expect(height).toEqual(expect.objectContaining({ unit: 'cm', value: 175.5 }));
  });

  it('clears dateOfBirth to null when the DOB field is blank', async () => {
    const updateProfile = jest.fn();
    mockGetCurrentUser.mockResolvedValue({ updateProfile });

    await persistFitnessDetails(details({ dob: '   ' }));

    expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({ dateOfBirth: null }));
  });

  it('creates a user with a generated name and no birthday when none exists', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    await persistFitnessDetails(details({ dob: '' }));

    expect(mockInitializeUser).toHaveBeenCalledTimes(1);
    const arg = mockInitializeUser.mock.calls[0][0];
    expect(arg.fullName).toEqual(expect.any(String));
    expect(arg.fullName.length).toBeGreaterThan(0);
    expect(arg.dateOfBirth).toBeNull();
    expect(arg.gender).toBe('male');
  });

  it('converts imperial input to kg / cm before storing', async () => {
    await persistFitnessDetails(
      details({ units: 'imperial', weight: '176.37', height: '70.87', fatPercentage: 18 })
    );

    const created = mockCreateMetric.mock.calls.map(([arg]: any[]) => arg);
    const weight = created.find((m: any) => m.type === 'weight');
    const height = created.find((m: any) => m.type === 'height');

    expect(weight.unit).toBe('kg');
    expect(weight.value).toBeCloseTo(80, 1);
    expect(height.unit).toBe('cm');
    expect(height.value).toBeCloseTo(180, 1);
    expect(created.find((m: any) => m.type === 'body_fat')).toMatchObject({ value: 18, unit: '%' });
  });

  it('updates today’s existing metric row instead of creating a duplicate', async () => {
    mockGetMetricsHistory.mockImplementation(async (type: string) =>
      type === 'weight' ? [{ id: 'metric-1' }] : []
    );

    await persistFitnessDetails(details({ fatPercentage: 20 }));

    expect(mockUpdateMetric).toHaveBeenCalledWith('metric-1', {
      value: 80,
      unit: 'kg',
      date: expect.any(Number),
    });
    expect(mockCreateMetric.mock.calls.map(([m]: any[]) => m.type)).toEqual(['height', 'body_fat']);
  });

  it('looks for the existing row within today’s local day only', async () => {
    await persistFitnessDetails(details());

    const [, range] = mockGetMetricsHistory.mock.calls[0];
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    expect(range.startDate).toBe(dayStart.getTime());
    expect(range.endDate).toBe(dayStart.getTime() + 24 * 60 * 60 * 1000 - 1);
  });

  it('skips metrics that are blank or non-positive', async () => {
    await persistFitnessDetails(
      details({ weight: '', height: '0', fatPercentage: 0 } as Partial<FitnessDetails>)
    );

    expect(mockCreateMetric).not.toHaveBeenCalled();
    expect(mockUpdateMetric).not.toHaveBeenCalled();
  });

  it('stamps new metrics with the current timezone so day keys can be re-derived', async () => {
    await persistFitnessDetails(details());

    for (const [arg] of mockCreateMetric.mock.calls as any[][]) {
      expect(typeof arg.timezone).toBe('string');
      expect(arg.timezone.length).toBeGreaterThan(0);
    }
  });

  it('persists the chosen unit system last so the form and settings agree', async () => {
    await persistFitnessDetails(details({ units: 'imperial' }));

    expect(mockSetUnits).toHaveBeenCalledWith('imperial');
  });
});

describe('persistFitnessProfile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetMetricsHistory.mockResolvedValue([]);
    mockGetCurrentUser.mockResolvedValue({ updateProfile: jest.fn() });
    mockInitializeUser.mockResolvedValue({ updateProfile: jest.fn() });
  });

  const full = {
    fullName: '  Ana  ',
    dateOfBirthMs: 1000,
    gender: 'female' as const,
    fitnessGoal: 'strength' as const,
    weightGoal: 'maintain' as const,
    activityLevel: 3 as const,
    liftingExperience: 'advanced' as const,
    weightKg: 62.5,
    heightCm: 168,
    bodyFatPercent: 22,
    units: 'imperial' as const,
  };

  it('creates the user with the given name and stores metric metrics as they are', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    await persistFitnessProfile(full);

    expect(mockInitializeUser).toHaveBeenCalledWith({
      fullName: 'Ana',
      dateOfBirth: 1000,
      gender: 'female',
      fitnessGoal: 'strength',
      weightGoal: 'maintain',
      activityLevel: 3,
      liftingExperience: 'advanced',
    });
    expect(mockCreateMetric).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'weight', value: 62.5, unit: 'kg' })
    );
    expect(mockCreateMetric).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'height', value: 168, unit: 'cm' })
    );
    expect(mockCreateMetric).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'body_fat', value: 22, unit: '%' })
    );
    expect(mockSetUnits).toHaveBeenCalledWith('imperial');
  });

  it('refuses to create a user it does not have the required answers for', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    await expect(persistFitnessProfile({ weightKg: 70 })).rejects.toThrow(/Cannot create/);
    expect(mockInitializeUser).not.toHaveBeenCalled();
    expect(mockCreateMetric).not.toHaveBeenCalled();
  });

  it('updates only the fields it was given on an existing user', async () => {
    const updateProfile = jest.fn();
    mockGetCurrentUser.mockResolvedValue({ updateProfile });

    await persistFitnessProfile({ weightGoal: 'lose' });

    expect(updateProfile).toHaveBeenCalledWith({ weightGoal: 'lose' });
    expect(mockCreateMetric).not.toHaveBeenCalled();
    expect(mockSetUnits).not.toHaveBeenCalled();
  });

  it('is idempotent for a day: a second run updates the readings instead of adding rows', async () => {
    mockGetMetricsHistory.mockResolvedValue([{ id: 'row-1' }]);

    await persistFitnessProfile({ weightKg: 70, heightCm: 175, bodyFatPercent: 15 });

    expect(mockCreateMetric).not.toHaveBeenCalled();
    expect(mockUpdateMetric).toHaveBeenCalledTimes(3);
    expect(mockUpdateMetric).toHaveBeenCalledWith(
      'row-1',
      expect.objectContaining({ value: 70, unit: 'kg' })
    );
  });

  it('skips non-positive and cleared readings and never keeps a blank name', async () => {
    const updateProfile = jest.fn();
    mockGetCurrentUser.mockResolvedValue({ updateProfile });

    await persistFitnessProfile({
      fullName: '   ',
      weightKg: 0,
      heightCm: -1,
      bodyFatPercent: null,
    });

    expect(updateProfile).toHaveBeenCalledWith({});
    expect(mockCreateMetric).not.toHaveBeenCalled();
    expect(mockUpdateMetric).not.toHaveBeenCalled();
  });

  it('generates a name when the person gave none', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    await persistFitnessProfile({ ...full, fullName: undefined, dateOfBirthMs: undefined });

    const arg = mockInitializeUser.mock.calls[0][0];
    expect(arg.fullName.length).toBeGreaterThan(0);
    expect(arg.dateOfBirth).toBeNull();
  });

  it('keeps the username shown while setup was skipped when the person gave no name', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    mockSettingsGet.mockResolvedValueOnce('PowerBuilder4821');

    await persistFitnessProfile({ ...full, fullName: undefined });

    expect(mockInitializeUser.mock.calls[0][0].fullName).toBe('PowerBuilder4821');
  });

  it('prefers a name the person typed over the stored username', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    mockSettingsGet.mockResolvedValueOnce('PowerBuilder4821');

    await persistFitnessProfile({ ...full, fullName: 'Ana' });

    expect(mockInitializeUser.mock.calls[0][0].fullName).toBe('Ana');
  });

  it('keeps a stored birthday when none is given for an existing user', async () => {
    const updateProfile = jest.fn();
    mockGetCurrentUser.mockResolvedValue({ updateProfile });

    await persistFitnessProfile({ ...full, dateOfBirthMs: undefined });

    expect(updateProfile).toHaveBeenCalledTimes(1);
    expect(updateProfile.mock.calls[0][0]).not.toHaveProperty('dateOfBirth');
  });

  it('clears a stored birthday when null is given for an existing user', async () => {
    const updateProfile = jest.fn();
    mockGetCurrentUser.mockResolvedValue({ updateProfile });

    await persistFitnessProfile({ ...full, dateOfBirthMs: null });

    expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({ dateOfBirth: null }));
  });
});
