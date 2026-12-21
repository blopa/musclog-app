import rawJson from '@/data/rules/progression.json';
import { DEFAULT_TARGET_REPS_IN_RESERVE } from '@/utils/setAdjustment';
import { MIN_RATED_SETS, GRINDING_AVERAGE_RIR } from '@/utils/weeklyTrainingRecommendation';
import {
  MIN_WEEKLY_FOOD_DAYS,
  MIN_WEEKLY_WEIGHT_ENTRIES,
} from '@/database/services/WeeklyReviewService';
import { LARGE_CHANGE_SHARE } from '@/components/weeklyReview/nutritionReason';
import {
  COMEBACK_MAX_LOAD_FACTOR,
  COMEBACK_RAMP_WEEKS,
  workoutRamp,
} from '@/utils/comeback/comebackProgram';
import { COMEBACK_OFFER_MIN_GAP_DAYS } from '@/utils/comeback/lapse';
import {
  COMEBACK_WEEK_BOUNDS,
  parseProgressionRules,
  progressionRules,
} from '@/utils/rules/progression';
import type { ComebackAnswers } from '@/utils/comeback/comebackState';

const withEdit = (edit: (raw: any) => void) => {
  const raw = structuredClone(rawJson) as any;
  edit(raw);
  return raw;
};

describe('progression rules shipped values', () => {
  it('pins the set progression values', () => {
    expect(progressionRules.setProgression).toEqual({
      compoundBaseReps: 10,
      isolationBaseReps: 14,
      repRangeHalfWidth: 2,
      strengthPlanReps: 6,
      maxLoadStepShare: 0.25,
      deloadShare: 0.1,
    });
    expect(DEFAULT_TARGET_REPS_IN_RESERVE).toBe(2);
    expect(progressionRules.setAdjustment.targetRepsInReserve).toBe(2);
  });

  it('pins the weekly training and review values', () => {
    expect(progressionRules.weeklyTraining).toEqual({
      minRatedSets: 6,
      grindingAverageRir: 0.5,
      minDeloadedExercises: 2,
      lighterWeekInterval: 6,
      lighterWeekTargetRir: 4,
      disruptedShare: 0.5,
    });
    expect(progressionRules.weeklyReview).toEqual({
      minFoodDays: 5,
      minWeightEntries: 3,
      largeChangeShare: 0.15,
    });
    expect(MIN_RATED_SETS).toBe(6);
    expect(GRINDING_AVERAGE_RIR).toBe(0.5);
    expect(MIN_WEEKLY_FOOD_DAYS).toBe(5);
    expect(MIN_WEEKLY_WEIGHT_ENTRIES).toBe(3);
    expect(LARGE_CHANGE_SHARE).toBe(0.15);
  });

  it('pins the comeback values', () => {
    const comeback = progressionRules.comeback;
    expect(comeback.rampWeeks).toBe(4);
    expect(comeback.maxLoadFactor).toBe(0.95);
    expect(comeback.baseLoadFactor).toEqual({
      under1m: 0.9,
      '1to3m': 0.8,
      '3to6m': 0.7,
      over6m: 0.6,
    });
    expect(comeback.defaultBreakLength).toBe('1to3m');
    expect(comeback.rampTargetRir).toEqual([4, 3, 3, 2]);
    expect(comeback.recoveryTargetRir).toBe(4);
    expect(comeback.recoveryDays).toBe(7);
    expect(comeback.maintenanceDays).toBe(28);
    expect(comeback.maintenanceEarlyReviewWeeks).toBe(2);
    expect(comeback.graduationGraceDays).toBe(7);
    expect(comeback.rampLoadStep).toEqual([0, 0.1, 0.2, 0.3]);
    expect(comeback.maxWorkingSetsByWeek).toEqual([2, 2, 3, null]);
    expect(comeback.lowEnergyWeek1MaxWorkingSets).toBe(1);
    expect(comeback.longBreakLengths).toEqual(['3to6m', 'over6m']);
    expect(comeback.offerMinGapDays).toBe(14);
    expect(COMEBACK_RAMP_WEEKS).toBe(4);
    expect(COMEBACK_MAX_LOAD_FACTOR).toBe(0.95);
    expect(COMEBACK_WEEK_BOUNDS).toEqual({ min: 4, max: 12 });
    expect(COMEBACK_OFFER_MIN_GAP_DAYS).toBe(14);
  });

  it('derives the workout ramp from the configured per-week values', () => {
    const answers: ComebackAnswers = { energy: 'ok' } as ComebackAnswers;
    const sets = [1, 2, 3, 4].map((week) => workoutRamp(answers, week)?.maxWorkingSets);
    expect(sets).toEqual([2, 2, 3, null]);
    expect(workoutRamp({ energy: 'low' } as ComebackAnswers, 1)?.maxWorkingSets).toBe(1);
  });

  it('parses the shipped JSON unchanged', () => {
    expect(() => parseProgressionRules(structuredClone(rawJson))).not.toThrow();
  });
});

describe('parseProgressionRules rejects invalid rules', () => {
  it('rejects a rampTargetRir list that does not match rampWeeks', () => {
    expect(() =>
      parseProgressionRules(
        withEdit((raw) => {
          raw.comeback.rampTargetRir = [4, 3, 3];
        })
      )
    ).toThrow();
  });

  it('rejects a base load factor above maxLoadFactor', () => {
    expect(() =>
      parseProgressionRules(
        withEdit((raw) => {
          raw.comeback.baseLoadFactor.over6m = 0.99;
        })
      )
    ).toThrow();
  });

  it('rejects minFoodDays above seven', () => {
    expect(() =>
      parseProgressionRules(
        withEdit((raw) => {
          raw.weeklyReview.minFoodDays = 8;
        })
      )
    ).toThrow();
  });

  it('rejects a deloadShare below its floor', () => {
    expect(() =>
      parseProgressionRules(
        withEdit((raw) => {
          raw.setProgression.deloadShare = 0.9;
        })
      )
    ).toThrow();
  });

  it('rejects a disruptedShare of one', () => {
    expect(() =>
      parseProgressionRules(
        withEdit((raw) => {
          raw.weeklyTraining.disruptedShare = 1;
        })
      )
    ).toThrow();
  });

  it('rejects an unknown extra key', () => {
    expect(() =>
      parseProgressionRules(
        withEdit((raw) => {
          raw.setProgression.unexpected = 1;
        })
      )
    ).toThrow();
  });

  describe('fresh start', () => {
    it('pins every shipped value', () => {
      expect(progressionRules.freshStart).toEqual({
        startDay: 26,
        firstMondayMinDay: 3,
        joinedDays: 14,
        lookbackEndDay: 23,
        lookbackWeeks: 8,
        establishedWeeks: 6,
        trainingDaysPerEstablishedWeek: 1,
        foodDaysPerEstablishedWeek: 5,
        suggestionMinWeeks: 2,
        training: { floor: 2, cap: 5, max: 7 },
        food: { floor: 3, cap: 7, max: 7 },
        defaultReminderTime: '18:00',
      });
    });

    it.each([
      [
        'a floor above its cap',
        (raw: any) => {
          raw.freshStart.training.floor = 6;
        },
      ],
      [
        'a cap above its max',
        (raw: any) => {
          raw.freshStart.training.max = 4;
        },
      ],
      [
        'establishedWeeks above lookbackWeeks',
        (raw: any) => {
          raw.freshStart.establishedWeeks = 9;
        },
      ],
      [
        'a bad defaultReminderTime',
        (raw: any) => {
          raw.freshStart.defaultReminderTime = '25:00';
        },
      ],
      [
        'an unknown extra key',
        (raw: any) => {
          raw.freshStart.unexpected = 1;
        },
      ],
    ])('rejects %s', (_name, edit) => {
      expect(() => parseProgressionRules(withEdit(edit))).toThrow();
    });
  });
});
