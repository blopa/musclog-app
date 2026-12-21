import {
  DEFAULT_COMEBACK_STATE,
  parseComebackState,
  serializeComebackState,
} from '@/utils/comeback/comebackState';
import { recentHardComebackReview } from '@/utils/comeback/comebackTraining';
import {
  answerAdaptiveComebackReview,
  reconcileComebackWeeks,
} from '@/utils/comeback/adaptiveComeback';
import { startedState } from '@/utils/comeback/comebackTransitions';

const day = (n: number) => new Date(2026, 8, 1 + n).getTime();
const start = () =>
  startedState(DEFAULT_COMEBACK_STATE, {
    today: day(0),
    track: 'workout',
    answers: { daysPerWeek: 2 },
  });

it('limits hard feedback to seven calendar days after the answer', () => {
  const passed = reconcileComebackWeeks(start(), day(7), [day(1), day(2)], []);
  const reviewed = answerAdaptiveComebackReview(passed, day(0), 1, 'hard', day(10));
  expect(recentHardComebackReview(reviewed, day(9))).toBeNull();
  expect(recentHardComebackReview(reviewed, day(16))).toBe(day(10));
  expect(recentHardComebackReview(reviewed, day(17))).toBeNull();
  expect(parseComebackState(serializeComebackState(reviewed))).toEqual(reviewed);
});
