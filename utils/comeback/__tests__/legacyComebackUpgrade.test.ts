import { upgradeLegacyComeback } from '@/utils/comeback/legacyComebackUpgrade';
import { DEFAULT_COMEBACK_STATE } from '@/utils/comeback/comebackState';

const day = (n: number) => new Date(2026, 8, 1 + n).getTime();

const legacy = (patch: Record<string, unknown> = {}) =>
  JSON.stringify({
    status: 'active',
    startedAt: day(0),
    track: 'workout',
    answers: { daysPerWeek: 2 },
    ...patch,
  });

describe('upgradeLegacyComeback', () => {
  it('returns null for a state already in the adaptive format', () => {
    const raw = JSON.stringify({ ...DEFAULT_COMEBACK_STATE, status: 'active', startedAt: day(0) });

    expect(upgradeLegacyComeback(raw, day(21))).toBeNull();
  });

  it('returns null for a comeback that is not active', () => {
    expect(upgradeLegacyComeback(legacy({ status: 'ended', endedAt: day(5) }), day(21))).toBeNull();
    expect(upgradeLegacyComeback(legacy({ status: 'none', startedAt: null }), day(21))).toBeNull();
  });

  it('returns null for unreadable input', () => {
    expect(upgradeLegacyComeback('not json', day(21))).toBeNull();
  });

  it('synthesizes a closed week with no attendance for each week that has passed', () => {
    const upgraded = upgradeLegacyComeback(legacy(), day(21));

    expect(upgraded?.adaptive.outcomes).toEqual(
      [1, 2, 3].map((calendarWeek) => ({
        calendarWeek,
        goal: 'workouts',
        target: 2,
        done: 0,
        attendanceCredited: true,
      }))
    );
    expect(upgraded).toMatchObject({ status: 'active', startedAt: day(0), endedAt: null });
  });

  it('does not credit the weeks held back by a legacy week shift', () => {
    const upgraded = upgradeLegacyComeback(legacy({ weekShift: 1 }), day(21));

    expect(upgraded?.adaptive.outcomes.map((week) => week.attendanceCredited)).toEqual([
      false,
      true,
      true,
    ]);
  });

  it('copies how a legacy check-in felt onto its week', () => {
    const upgraded = upgradeLegacyComeback(
      legacy({ checkpoints: [{ week: 2, at: day(14), feel: 'hard' }] }),
      day(21)
    );

    expect(upgraded?.adaptive.outcomes[1]).toMatchObject({ calendarWeek: 2, feel: 'hard' });
    expect(upgraded?.adaptive.outcomes[0]).not.toHaveProperty('feel');
  });

  it('never synthesizes more weeks than the ramp has', () => {
    const upgraded = upgradeLegacyComeback(legacy(), day(70));

    expect(upgraded?.adaptive.outcomes).toHaveLength(4);
  });
});
