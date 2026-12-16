import {
  parseDismissedSetupNudges,
  pickSetupNudge,
  serializeDismissedSetupNudges,
  trackedSetupNudges,
} from '@/utils/setupNudge';

const none = { lastFoodAt: null, lastWorkoutAt: null };
const foodOnly = { lastFoodAt: 1, lastWorkoutAt: null };
const workoutOnly = { lastFoodAt: null, lastWorkoutAt: 2 };
const both = { lastFoodAt: 1, lastWorkoutAt: 2 };

describe('setupNudge', () => {
  describe('parseDismissedSetupNudges', () => {
    it('keeps only known triggers', () => {
      expect(parseDismissedSetupNudges('food,x,workout')).toEqual(['food', 'workout']);
    });

    it('returns an empty list for an empty string', () => {
      expect(parseDismissedSetupNudges('')).toEqual([]);
    });
  });

  describe('serializeDismissedSetupNudges', () => {
    it('joins triggers with a comma', () => {
      expect(serializeDismissedSetupNudges(['food', 'workout'])).toBe('food,workout');
    });

    it('round-trips through parse', () => {
      const triggers = ['workout'] as const;
      expect(parseDismissedSetupNudges(serializeDismissedSetupNudges(triggers))).toEqual([
        'workout',
      ]);
    });
  });

  describe('trackedSetupNudges', () => {
    it('is empty when nothing was tracked', () => {
      expect(trackedSetupNudges(none)).toEqual([]);
    });

    it('returns food when food was tracked', () => {
      expect(trackedSetupNudges(foodOnly)).toEqual(['food']);
    });

    it('returns workout when a workout was tracked', () => {
      expect(trackedSetupNudges(workoutOnly)).toEqual(['workout']);
    });

    it('returns food before workout when both were tracked', () => {
      expect(trackedSetupNudges(both)).toEqual(['food', 'workout']);
    });
  });

  describe('pickSetupNudge', () => {
    it('returns null when nothing is tracked', () => {
      expect(pickSetupNudge(['food', 'workout'], none, [])).toBeNull();
    });

    it('returns the first requested trigger that is tracked', () => {
      expect(pickSetupNudge(['workout', 'food'], both, [])).toBe('workout');
    });

    it('skips a dismissed trigger and falls through to the next one', () => {
      expect(pickSetupNudge(['food', 'workout'], both, ['food'])).toBe('workout');
    });

    it('returns null when every tracked trigger is dismissed', () => {
      expect(pickSetupNudge(['food'], foodOnly, ['food'])).toBeNull();
    });

    it('ignores triggers that were not requested', () => {
      expect(pickSetupNudge(['workout'], foodOnly, [])).toBeNull();
    });
  });
});
