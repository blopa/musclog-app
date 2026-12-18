import { celebrationHaptic, recordHaptic } from '@/utils/feedbackHaptics';
import { JUST_FINISHED_WINDOW_MS, playWorkoutSummaryHaptic } from '@/utils/workoutSummaryHaptic';

jest.mock('@/utils/feedbackHaptics', () => ({
  celebrationHaptic: jest.fn(),
  recordHaptic: jest.fn(),
}));

const NOW = 1_000_000_000_000;

beforeEach(() => {
  jest.clearAllMocks();
});

it('plays the record cue only when there are personal records just after finishing', () => {
  playWorkoutSummaryHaptic({ personalRecords: 2, completedAt: NOW - 60_000, now: NOW });
  expect(recordHaptic).toHaveBeenCalledTimes(1);
  expect(celebrationHaptic).not.toHaveBeenCalled();
});

it('plays the celebration cue when there are no records just after finishing', () => {
  playWorkoutSummaryHaptic({ personalRecords: 0, completedAt: NOW - 60_000, now: NOW });
  expect(celebrationHaptic).toHaveBeenCalledTimes(1);
  expect(recordHaptic).not.toHaveBeenCalled();
});

it('plays nothing for a workout finished more than the window ago', () => {
  playWorkoutSummaryHaptic({
    personalRecords: 1,
    completedAt: NOW - JUST_FINISHED_WINDOW_MS - 60_000,
    now: NOW,
  });
  playWorkoutSummaryHaptic({
    personalRecords: 0,
    completedAt: NOW - 16 * 60 * 1000,
    now: NOW,
  });
  expect(recordHaptic).not.toHaveBeenCalled();
  expect(celebrationHaptic).not.toHaveBeenCalled();
});

it('plays nothing without a completion time', () => {
  playWorkoutSummaryHaptic({ personalRecords: 1, completedAt: null, now: NOW });
  playWorkoutSummaryHaptic({ personalRecords: 0, completedAt: undefined, now: NOW });
  expect(recordHaptic).not.toHaveBeenCalled();
  expect(celebrationHaptic).not.toHaveBeenCalled();
});

it('plays exactly at the window edge', () => {
  playWorkoutSummaryHaptic({
    personalRecords: 0,
    completedAt: NOW - JUST_FINISHED_WINDOW_MS,
    now: NOW,
  });
  expect(celebrationHaptic).toHaveBeenCalledTimes(1);
});
