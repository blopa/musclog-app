import {
  DEFAULT_COMEBACK_STATE,
  parseComebackState,
  serializeComebackState,
} from '@/utils/comeback/comebackState';
import { startedState } from '@/utils/comeback/comebackTransitions';
import {
  pauseComeback,
  resumeComeback,
  isComebackPaused,
  beginMaintenance,
  maintenanceWeek,
  comebackBoundary,
  recentHardComebackReview,
} from '@/utils/comeback/comebackSupport';
import {
  answerAdaptiveComebackReview,
  reconcileComebackWeeks,
} from '@/utils/comeback/adaptiveComeback';
import { comebackWeek, currentWorkoutRamp } from '@/utils/comeback/comebackProgram';

const day = (n: number) => new Date(2026, 8, 1 + n).getTime();
const start = () =>
  startedState(DEFAULT_COMEBACK_STATE, {
    today: day(0),
    track: 'workout',
    answers: { daysPerWeek: 2 },
  });

it('preserves completed weeks and excludes paused calendar days from attendance', () => {
  const first = reconcileComebackWeeks(start(), day(7), [day(1), day(4)], []);
  const paused = pauseComeback(first, day(9));
  expect(isComebackPaused(paused)).toBe(true);
  expect(currentWorkoutRamp(paused, day(20))).toBeNull();
  const resumed = resumeComeback(paused, day(16));
  expect(comebackBoundary(resumed, 14, day(21))).toBe(day(21));
  const result = reconcileComebackWeeks(
    resumed,
    day(21),
    [day(1), day(4), day(8), day(11), day(17)],
    []
  );
  expect(comebackWeek(result, day(21))).toBe(3);
  expect(result.adaptive?.outcomes[1].workoutCount).toBe(2);
  expect(parseComebackState(serializeComebackState(result))).toEqual(result);
});

it('counts activity before a midday pause and after midday resume, but not during it', () => {
  const morning = day(6) + 9 * 3600000;
  const paused = pauseComeback(start(), day(6) + 12 * 3600000);
  const resumed = resumeComeback(paused, day(8) + 12 * 3600000);
  const result = reconcileComebackWeeks(
    resumed,
    day(9),
    [morning, day(6) + 13 * 3600000, day(8) + 11 * 3600000, day(8) + 14 * 3600000],
    []
  );
  expect(result.adaptive?.outcomes[0].workoutCount).toBe(2);
});

it('limits hard feedback to seven calendar days after the answer', () => {
  const passed = reconcileComebackWeeks(start(), day(7), [day(1), day(2)], []);
  const reviewed = answerAdaptiveComebackReview(passed, day(0), 1, 'hard', day(10));
  expect(recentHardComebackReview(reviewed, day(9))).toBeNull();
  expect(recentHardComebackReview(reviewed, day(16))).toBe(day(10));
  expect(recentHardComebackReview(reviewed, day(17))).toBeNull();
  expect(parseComebackState(serializeComebackState(reviewed))).toEqual(reviewed);
});

it('does not add duplicate pauses or reset progress when resuming', () => {
  const paused = pauseComeback(start(), day(2));
  expect(pauseComeback(paused, day(3))).toBe(paused);
  const resumed = resumeComeback(paused, day(5));
  expect(resumeComeback(resumed, day(6))).toBe(resumed);
});

it('maintenance is finite and can be dismissed', () => {
  const state = beginMaintenance(start(), day(28));
  expect(maintenanceWeek(state, day(28))).toBe(1);
  expect(maintenanceWeek(state, day(49))).toBe(4);
  expect(maintenanceWeek(state, day(56))).toBeNull();
  expect(
    maintenanceWeek(
      { ...state, support: { pauses: [], maintenanceAt: day(28), maintenanceDismissed: true } },
      day(30)
    )
  ).toBeNull();
});
