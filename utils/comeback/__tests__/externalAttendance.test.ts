import {
  confirmExternalAttendance,
  reconcileComebackWeeks,
} from '@/utils/comeback/adaptiveComeback';
import { comebackWeek } from '@/utils/comeback/comebackProgram';
import {
  DEFAULT_COMEBACK_STATE,
  parseComebackState,
  serializeComebackState,
} from '@/utils/comeback/comebackState';
import { startedState } from '@/utils/comeback/comebackTransitions';

const day = (n: number) => new Date(2026, 8, 1 + n).getTime();

it('honors explicit external attendance without manufacturing workout logs or volume', () => {
  const started = startedState(DEFAULT_COMEBACK_STATE, {
    today: day(0),
    track: 'workout',
    answers: { daysPerWeek: 2 },
  });
  const missed = reconcileComebackWeeks(started, day(7), [], []);
  const confirmed = confirmExternalAttendance(missed, day(0), 1);
  expect(confirmed.adaptive?.outcomes[0]).toMatchObject({ workoutCount: 0, reportedGoalMet: true });
  expect(comebackWeek(confirmed, day(7))).toBe(2);
  expect(confirmExternalAttendance(confirmed, day(0), 1)).toBe(confirmed);
  expect(confirmExternalAttendance(missed, day(-1), 1)).toBe(missed);
  expect(parseComebackState(serializeComebackState(confirmed)).adaptive).toEqual(
    confirmed.adaptive
  );
});

it('does not confirm attendance for a nutrition-only plan', () => {
  const started = startedState(DEFAULT_COMEBACK_STATE, {
    today: day(0),
    track: 'nutrition',
    answers: {},
  });
  const missed = reconcileComebackWeeks(started, day(7), [], []);
  expect(confirmExternalAttendance(missed, day(0), 1)).toBe(missed);
});
