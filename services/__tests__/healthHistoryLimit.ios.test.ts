const mockGetEarliestAuthorizedSampleDates = jest.fn();

jest.mock('@kingstinct/react-native-healthkit', () => ({
  getEarliestAuthorizedSampleDates: (...args: unknown[]) =>
    mockGetEarliestAuthorizedSampleDates(...args),
}));

const { getHealthHistoryLimit } = jest.requireActual<
  typeof import('@/services/healthHistoryLimit.ios')
>('@/services/healthHistoryLimit.ios.ts');

describe('getHealthHistoryLimit (iOS)', () => {
  beforeEach(() => {
    mockGetEarliestAuthorizedSampleDates.mockReset();
  });

  it('reports not limited when HealthKit returns no lower bounds', async () => {
    mockGetEarliestAuthorizedSampleDates.mockResolvedValue({});
    expect(await getHealthHistoryLimit()).toEqual({ limited: false, earliestMs: null });
  });

  it('reports the earliest lower bound when HealthKit returns limited dates', async () => {
    const older = new Date('2026-11-01T00:00:00.000Z');
    const newer = new Date('2026-11-15T00:00:00.000Z');
    mockGetEarliestAuthorizedSampleDates.mockResolvedValue({
      HKQuantityTypeIdentifierBodyMass: newer,
      HKQuantityTypeIdentifierStepCount: older,
    });

    expect(await getHealthHistoryLimit()).toEqual({
      limited: true,
      earliestMs: older.getTime(),
    });
  });

  it('fails open when the native call throws', async () => {
    mockGetEarliestAuthorizedSampleDates.mockRejectedValue(new Error('unsupported'));
    expect(await getHealthHistoryLimit()).toEqual({ limited: false, earliestMs: null });
  });
});
