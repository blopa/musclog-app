import { NAV_ITEM_KEYS, type NavItemKey } from '@/constants/settings';
import { SETTINGS } from '@/constants/settingDefinitions';
import { TRACKING_FOCUSES, tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import {
  FOCUS_PRESETS,
  focusSwitchPatch,
  isUntouchedPresetHomeActions,
  type TrackingFocusPreset,
} from '@/utils/trackingFocusPreset';

function applyPatch(
  base: TrackingFocusPreset,
  patch: ReturnType<typeof focusSwitchPatch>
): TrackingFocusPreset {
  return {
    ...base,
    ...patch,
  };
}

describe('trackingFocus', () => {
  describe('SETTINGS.trackingFocus.parse', () => {
    it.each(['both', 'workout', 'nutrition'] as const)('parses %s', (value) => {
      expect(SETTINGS.trackingFocus.parse(value)).toBe(value);
    });

    it.each(['', 'unknown', 'workouts', 'calories'])('defaults %p to "both"', (raw) => {
      expect(SETTINGS.trackingFocus.parse(raw)).toBe('both');
    });
  });

  describe('tracksWorkouts and tracksNutrition', () => {
    it('reflects which domains each focus enables', () => {
      expect(tracksWorkouts('both')).toBe(true);
      expect(tracksNutrition('both')).toBe(true);

      expect(tracksWorkouts('workout')).toBe(true);
      expect(tracksNutrition('workout')).toBe(false);

      expect(tracksWorkouts('nutrition')).toBe(false);
      expect(tracksNutrition('nutrition')).toBe(true);
    });
  });

  describe('focusSwitchPatch', () => {
    it.each(['both', 'workout', 'nutrition'] as const)(
      'returns an empty patch when switching %s to itself',
      (focus) => {
        expect(focusSwitchPatch(FOCUS_PRESETS[focus], focus, focus)).toEqual({});
      }
    );

    it('round-trips both -> workout -> both back to FOCUS_PRESETS.both', () => {
      const toWorkout = focusSwitchPatch(FOCUS_PRESETS.both, 'both', 'workout');
      const afterWorkout = applyPatch(FOCUS_PRESETS.both, toWorkout);
      expect(afterWorkout).toEqual(FOCUS_PRESETS.workout);

      const backToBoth = focusSwitchPatch(afterWorkout, 'workout', 'both');
      expect(applyPatch(afterWorkout, backToBoth)).toEqual(FOCUS_PRESETS.both);
    });

    it('round-trips both -> nutrition -> both back to FOCUS_PRESETS.both', () => {
      const toNutrition = focusSwitchPatch(FOCUS_PRESETS.both, 'both', 'nutrition');
      const afterNutrition = applyPatch(FOCUS_PRESETS.both, toNutrition);
      expect(afterNutrition).toEqual(FOCUS_PRESETS.nutrition);

      const backToBoth = focusSwitchPatch(afterNutrition, 'nutrition', 'both');
      expect(applyPatch(afterNutrition, backToBoth)).toEqual(FOCUS_PRESETS.both);
    });

    it('updates untouched fields when switching workout -> nutrition', () => {
      const patch = focusSwitchPatch(FOCUS_PRESETS.workout, 'workout', 'nutrition');

      expect(patch).toEqual({
        navSlot1: FOCUS_PRESETS.nutrition.navSlot1,
        homeActions: FOCUS_PRESETS.nutrition.homeActions,
        homeHeatmaps: FOCUS_PRESETS.nutrition.homeHeatmaps,
      });
      expect(applyPatch(FOCUS_PRESETS.workout, patch)).toEqual(FOCUS_PRESETS.nutrition);
    });

    it('keeps customized navSlot1 when switching', () => {
      const current: TrackingFocusPreset = { ...FOCUS_PRESETS.both, navSlot1: 'notes' };
      const patch = focusSwitchPatch(current, 'both', 'nutrition');

      expect(patch.navSlot1).toBeUndefined();
      expect(patch).toEqual({
        navSlot2: FOCUS_PRESETS.nutrition.navSlot2,
        homeActions: FOCUS_PRESETS.nutrition.homeActions,
        homeHeatmaps: FOCUS_PRESETS.nutrition.homeHeatmaps,
      });
    });

    it('keeps customized navSlot2 when switching', () => {
      const current: TrackingFocusPreset = { ...FOCUS_PRESETS.both, navSlot2: 'notes' };
      const patch = focusSwitchPatch(current, 'both', 'workout');

      expect(patch.navSlot2).toBeUndefined();
      expect(patch).toEqual({
        homeActions: FOCUS_PRESETS.workout.homeActions,
        homeHeatmaps: FOCUS_PRESETS.workout.homeHeatmaps,
      });
    });

    it('keeps customized navSlot3 when switching', () => {
      const current: TrackingFocusPreset = { ...FOCUS_PRESETS.both, navSlot3: 'profile' };
      const patch = focusSwitchPatch(current, 'both', 'workout');

      expect(patch.navSlot3).toBeUndefined();
      expect(applyPatch(current, patch).navSlot3).toBe('profile');
    });

    it('keeps customized homeActions when switching', () => {
      const customActions = ['start_workout', 'add_note'] as const;
      const current: TrackingFocusPreset = { ...FOCUS_PRESETS.both, homeActions: customActions };
      const patch = focusSwitchPatch(current, 'both', 'workout');

      expect(patch.homeActions).toBeUndefined();
      expect(patch).toEqual({
        navSlot2: FOCUS_PRESETS.workout.navSlot2,
        homeHeatmaps: FOCUS_PRESETS.workout.homeHeatmaps,
      });
    });

    it('keeps customized homeHeatmaps when switching', () => {
      const current: TrackingFocusPreset = { ...FOCUS_PRESETS.both, homeHeatmaps: 'both' };
      const patch = focusSwitchPatch(current, 'both', 'workout');

      expect(patch.homeHeatmaps).toBeUndefined();
      expect(patch).toEqual({
        navSlot2: FOCUS_PRESETS.workout.navSlot2,
        homeActions: FOCUS_PRESETS.workout.homeActions,
      });
    });
    it('keeps Food where the person put it instead of adding a second Food tab', () => {
      const current: TrackingFocusPreset = {
        ...FOCUS_PRESETS.both,
        navSlot2: 'notes',
        navSlot3: 'food',
      };
      const patch = focusSwitchPatch(current, 'both', 'nutrition');

      expect(patch.navSlot1).toBeUndefined();
      expect(applyPatch(current, patch)).toMatchObject({
        navSlot1: 'workouts',
        navSlot2: 'notes',
        navSlot3: 'food',
      });
    });

    it('keeps Progress where the person put it instead of adding a second Progress tab', () => {
      const current: TrackingFocusPreset = { ...FOCUS_PRESETS.both, navSlot3: 'progress' };
      const patch = focusSwitchPatch(current, 'both', 'workout');

      expect(patch.navSlot2).toBeUndefined();
      expect(applyPatch(current, patch)).toMatchObject({
        navSlot1: 'workouts',
        navSlot2: 'food',
        navSlot3: 'progress',
      });
    });

    it('still moves a preset tab into a slot the same switch frees', () => {
      expect(
        applyPatch(FOCUS_PRESETS.both, focusSwitchPatch(FOCUS_PRESETS.both, 'both', 'nutrition'))
      ).toEqual(FOCUS_PRESETS.nutrition);
    });

    it('never leaves the same destination in two slots', () => {
      const bars: [NavItemKey, NavItemKey, NavItemKey][] = [];

      for (const first of NAV_ITEM_KEYS) {
        for (const second of NAV_ITEM_KEYS) {
          for (const third of NAV_ITEM_KEYS) {
            if (first !== second && second !== third && first !== third) {
              bars.push([first, second, third]);
            }
          }
        }
      }

      for (const from of TRACKING_FOCUSES) {
        for (const to of TRACKING_FOCUSES) {
          for (const [navSlot1, navSlot2, navSlot3] of bars) {
            const current = { ...FOCUS_PRESETS[from], navSlot1, navSlot2, navSlot3 };
            const result = applyPatch(current, focusSwitchPatch(current, from, to));
            const slots = [result.navSlot1, result.navSlot2, result.navSlot3];

            expect(new Set(slots).size).toBe(3);
          }
        }
      }
    });
    it('tells an untouched preset list of any focus from a customized one', () => {
      for (const focus of TRACKING_FOCUSES) {
        expect(isUntouchedPresetHomeActions(FOCUS_PRESETS[focus].homeActions)).toBe(true);
      }

      expect(isUntouchedPresetHomeActions(['track_food', 'my_meals'])).toBe(false);
      expect(isUntouchedPresetHomeActions(['track_food', 'start_workout'])).toBe(false);
    });
  });
});
