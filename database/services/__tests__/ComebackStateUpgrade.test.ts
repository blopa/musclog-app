import { ComebackProgressService } from '@/database/services/ComebackProgressService';
import { ComebackStateUpgrade } from '@/database/services/ComebackStateUpgrade';
import { SettingsService } from '@/database/services/SettingsService';
import { serializeComebackState, DEFAULT_COMEBACK_STATE } from '@/utils/comeback/comebackState';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { getRaw: jest.fn(), set: jest.fn() },
}));

jest.mock('@/database/services/ComebackProgressService', () => ({
  ComebackProgressService: { attendance: jest.fn() },
}));

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 20, 12).getTime();
const startedAt = NOW - 3 * 7 * DAY;

const legacyRunningPlan = JSON.stringify({
  status: 'active',
  track: 'both',
  startedAt,
  baseBefore: startedAt,
  endedAt: null,
  weekShift: 0,
  answers: { breakLength: '1to3m' },
  checkpoints: [],
  minimumDays: [],
  offerDismissal: null,
});

describe('ComebackStateUpgrade', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(ComebackProgressService.attendance).mockResolvedValue({
      workoutAt: [],
      foodAt: [],
    } as never);
  });

  it('upgrades a stored legacy running plan and writes it once', async () => {
    jest.mocked(SettingsService.getRaw).mockResolvedValue(legacyRunningPlan);

    expect(await ComebackStateUpgrade.run(NOW)).toBe(true);

    expect(SettingsService.set).toHaveBeenCalledTimes(1);
    const [, written] = jest.mocked(SettingsService.set).mock.calls[0] as [
      unknown,
      { adaptive: { outcomes: { calendarWeek: number; attendanceCredited?: boolean }[] } },
    ];
    expect(written.adaptive.outcomes[0]).toMatchObject({
      calendarWeek: 1,
      attendanceCredited: true,
    });
    expect(written.adaptive.outcomes.length).toBeGreaterThan(0);
  });

  it('does not upgrade the same legacy plan again once it is stored in the new format', async () => {
    jest.mocked(SettingsService.getRaw).mockResolvedValueOnce(legacyRunningPlan);
    await ComebackStateUpgrade.run(NOW);
    const stored = jest.mocked(SettingsService.set).mock.calls[0][1];

    jest.mocked(SettingsService.getRaw).mockResolvedValueOnce(JSON.stringify(stored));
    expect(await ComebackStateUpgrade.run(NOW)).toBe(false);
    expect(SettingsService.set).toHaveBeenCalledTimes(1);
  });

  it('leaves a state already in the new format alone', async () => {
    jest.mocked(SettingsService.getRaw).mockResolvedValue(
      serializeComebackState({
        ...DEFAULT_COMEBACK_STATE,
        status: 'active',
        startedAt,
        baseBefore: startedAt,
      })
    );

    expect(await ComebackStateUpgrade.run(NOW)).toBe(false);
    expect(SettingsService.set).not.toHaveBeenCalled();
    expect(ComebackProgressService.attendance).not.toHaveBeenCalled();
  });

  it('does nothing when nothing is stored', async () => {
    jest.mocked(SettingsService.getRaw).mockResolvedValue(undefined);

    expect(await ComebackStateUpgrade.run(NOW)).toBe(false);
    expect(SettingsService.set).not.toHaveBeenCalled();
  });
});
