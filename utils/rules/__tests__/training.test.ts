import rawJson from '@/data/rules/training.json';
import {
  DEFAULT_BAR_WEIGHT_KG,
  DEFAULT_WEIGHT_INCREMENT_KG,
  defaultBarWeightKg,
  defaultWeightIncrementKg,
} from '@/utils/gym';
import {
  defaultRepCeilingFor,
  DEFAULT_BODYWEIGHT_REP_CEILING,
  WHOLE_BODY_REP_CEILING,
} from '@/utils/bodyweightRepCeiling';
import { EMPTY_BAR_REPS, WARMUP_RAMP, WARMUP_REST_SECONDS } from '@/utils/warmupSets';
import {
  DEFAULT_REST_SECONDS,
  GET_READY_SECONDS,
  MAX_REST_SECONDS,
  MIN_REST_SECONDS,
  REST_SECONDS_STEP,
} from '@/constants/restTimer';
import {
  MAX_E1RM_REPS,
  RS_ADVANCED,
  RS_ELITE,
  RS_INTERMEDIATE,
  RS_NOVICE,
  FEMALE_STRENGTH_FACTOR_DEFAULT,
  FEMALE_STRENGTH_FACTOR_LEGS,
  FEMALE_STRENGTH_FACTOR_UPPER,
} from '@/utils/relativeStrength';
import { parseTrainingRules, trainingRules } from '@/utils/rules/training';

const clone = () => structuredClone(rawJson) as typeof rawJson;

describe('training rules shipped values', () => {
  it('pins the shortest plan request', () => {
    expect(trainingRules.planGeneration).toEqual({ minDescriptionLength: 10 });
  });

  it('pins the new template set defaults', () => {
    expect(trainingRules.templateSetDefaults).toEqual({ sets: 3, reps: 10, restSeconds: 60 });
  });

  it('pins the load values', () => {
    expect(trainingRules.load.barWeight).toEqual({ metric: 20, imperial: 45 });
    expect(trainingRules.load.weightIncrement).toEqual({ metric: 2.5, imperial: 5 });
    expect(trainingRules.load.plates.metric).toEqual([25, 20, 15, 10, 5, 2.5, 1.25]);
    expect(trainingRules.load.plates.imperial).toEqual([45, 35, 25, 10, 5, 2.5]);
    expect(trainingRules.load.commercialPlateCount).toBe(20);
    expect(trainingRules.load.noGymBarStep).toEqual({ metric: 2.5, imperial: 5 });
    expect(trainingRules.load.noGymFineStep).toEqual({ metric: 0.5, imperial: 1 });
    expect(trainingRules.load.legacyInputStep).toBe(0.5);
  });

  it('pins bodyweight, warm-up, rest and strength values', () => {
    expect(trainingRules.bodyweight).toEqual({
      defaultRepCeiling: 25,
      wholeBodyRepCeiling: 15,
      wholeBodyLoadMultiplier: 0.85,
    });
    expect(trainingRules.warmup.ramp).toEqual([
      { fraction: 0.4, reps: 5 },
      { fraction: 0.6, reps: 3 },
      { fraction: 0.8, reps: 2 },
    ]);
    expect(trainingRules.warmup.emptyBarReps).toBe(10);
    expect(trainingRules.warmup.emptyBarMinRampRatio).toBe(1.5);
    expect(trainingRules.warmup.skipBelowBarRatio).toBe(1.15);
    expect(trainingRules.warmup.maxFractionOfWorking).toBe(0.9);
    expect(trainingRules.warmup.restSeconds).toBe(45);
    expect(trainingRules.rest).toEqual({
      defaultSeconds: 90,
      minSeconds: 15,
      maxSeconds: 600,
      stepSeconds: 15,
      getReadySeconds: 10,
    });
    expect(trainingRules.strength.tiers).toEqual({
      novice: 0.6,
      intermediate: 1.0,
      advanced: 1.5,
      elite: 1.8,
    });
    expect(trainingRules.strength.maxE1rmReps).toBe(10);
    expect(trainingRules.strength.femaleFactors).toEqual({ legs: 0.75, upper: 0.6, default: 0.7 });
    expect(trainingRules.substitution).toEqual({
      sameFamily: 100,
      sameMuscleGroup: 20,
      sameMechanic: 15,
      sameEquipment: 10,
      recentlyUsed: 5,
      disliked: -60,
    });
  });

  it('exports equal the rules values', () => {
    expect(DEFAULT_BAR_WEIGHT_KG).toBe(20);
    expect(DEFAULT_WEIGHT_INCREMENT_KG).toBe(2.5);
    expect(defaultBarWeightKg('imperial')).toBeCloseTo(20.41, 1);
    expect(defaultWeightIncrementKg('imperial')).toBeCloseTo(2.27, 1);
    expect(DEFAULT_BODYWEIGHT_REP_CEILING).toBe(25);
    expect(WHOLE_BODY_REP_CEILING).toBe(15);
    expect(WARMUP_RAMP).toEqual(trainingRules.warmup.ramp);
    expect(EMPTY_BAR_REPS).toBe(10);
    expect(WARMUP_REST_SECONDS).toBe(45);
    expect(DEFAULT_REST_SECONDS).toBe(90);
    expect(MIN_REST_SECONDS).toBe(15);
    expect(MAX_REST_SECONDS).toBe(600);
    expect(REST_SECONDS_STEP).toBe(15);
    expect(GET_READY_SECONDS).toBe(10);
    expect(RS_NOVICE).toBe(0.6);
    expect(RS_INTERMEDIATE).toBe(1.0);
    expect(RS_ADVANCED).toBe(1.5);
    expect(RS_ELITE).toBe(1.8);
    expect(MAX_E1RM_REPS).toBe(10);
    expect(FEMALE_STRENGTH_FACTOR_LEGS).toBe(0.75);
    expect(FEMALE_STRENGTH_FACTOR_UPPER).toBe(0.6);
    expect(FEMALE_STRENGTH_FACTOR_DEFAULT).toBe(0.7);
  });

  it('defaultRepCeilingFor picks the whole-body or default ceiling', () => {
    expect(defaultRepCeilingFor(0.9)).toBe(15);
    expect(defaultRepCeilingFor(0.3)).toBe(25);
  });
});

describe('parseTrainingRules', () => {
  it('accepts the unmodified JSON', () => {
    expect(() => parseTrainingRules(clone())).not.toThrow();
  });

  it.each<[string, (raw: ReturnType<typeof clone>) => void]>([
    [
      'rest.minSeconds above defaultSeconds',
      (raw) => {
        raw.rest.minSeconds = 100;
      },
    ],
    [
      'strength tiers not ascending',
      (raw) => {
        raw.strength.tiers.intermediate = 2;
      },
    ],
    [
      'warm-up fractions not ascending',
      (raw) => {
        raw.warmup.ramp[1].fraction = 0.3;
      },
    ],
    [
      'barWeight missing imperial',
      (raw) => {
        delete (raw.load.barWeight as Partial<typeof raw.load.barWeight>).imperial;
      },
    ],
    [
      'barWeight.metric 101',
      (raw) => {
        raw.load.barWeight.metric = 101;
      },
    ],
    [
      'substitution.disliked 5',
      (raw) => {
        raw.substitution.disliked = 5;
      },
    ],
    [
      'unknown extra key',
      (raw) => {
        (raw as Record<string, unknown>).extra = 1;
      },
    ],
  ])('rejects %s', (_name, mutate) => {
    const raw = clone();
    mutate(raw);
    expect(() => parseTrainingRules(raw)).toThrow();
  });
});

describe('frequentExercises rules', () => {
  it('pins the frequent exercises window and half-life', () => {
    expect(trainingRules.frequentExercises).toEqual({ lookbackDays: 90, halfLifeDays: 28 });
  });

  it('refuses a lookback window outside its bounds', () => {
    const low = clone();
    low.frequentExercises.lookbackDays = 3;
    expect(() => parseTrainingRules(low)).toThrow();
    const high = clone();
    high.frequentExercises.lookbackDays = 400;
    expect(() => parseTrainingRules(high)).toThrow();
  });

  it('refuses a half-life that is zero or not a whole number', () => {
    const zero = clone();
    zero.frequentExercises.halfLifeDays = 0;
    expect(() => parseTrainingRules(zero)).toThrow();
    const fractional = clone();
    fractional.frequentExercises.halfLifeDays = 2.5;
    expect(() => parseTrainingRules(fractional)).toThrow();
  });

  it('refuses an unknown key inside frequentExercises', () => {
    const extra = clone();
    (extra.frequentExercises as Record<string, unknown>).extra = 1;
    expect(() => parseTrainingRules(extra)).toThrow();
  });
});

test('pins rest game timing and rejects invalid windows', () => {
  expect(trainingRules.restGame).toEqual({
    qteMinMs: 2500,
    qteMaxMs: 4500,
    ringStartScale: 2,
    ringWarnMs: 600,
    ringLeadMinMs: 600,
    ringLeadMaxMs: 1900,
    goodWindowMinMs: 60,
    goodWindowMaxMs: 450,
    perfectShare: 0.4,
    fastAscentMs: 260,
    missStallMs: 600,
    slowAscentMs: 1800,
    gapMs: 500,
    struggleAmplitudeMs: 110,
    struggleCycleMs: 160,
  });
  const badShare = clone();
  badShare.restGame.perfectShare = 1.1;
  expect(() => parseTrainingRules(badShare)).toThrow();
  const flat = clone();
  flat.restGame.ringStartScale = 1;
  expect(() => parseTrainingRules(flat)).toThrow();
  const slowSnap = clone();
  slowSnap.restGame.fastAscentMs = slowSnap.restGame.slowAscentMs;
  expect(() => parseTrainingRules(slowSnap)).toThrow();
  const leadPastQte = clone();
  leadPastQte.restGame.ringLeadMaxMs =
    leadPastQte.restGame.qteMinMs - leadPastQte.restGame.ringWarnMs + 1;
  expect(() => parseTrainingRules(leadPastQte)).toThrow();
  const leadTooShort = clone();
  leadTooShort.restGame.goodWindowMaxMs = 1000;
  expect(() => parseTrainingRules(leadTooShort)).toThrow();
  const leadRange = clone();
  leadRange.restGame.ringLeadMinMs = leadRange.restGame.ringLeadMaxMs + 1;
  expect(() => parseTrainingRules(leadRange)).toThrow();
});

describe('workoutVoice rules', () => {
  it('pins the workout voice confidence threshold', () => {
    expect(trainingRules.workoutVoice).toEqual({ confidenceThreshold: 0.65 });
  });

  it.each([0, -0.1, 1, 1.2])('rejects confidenceThreshold %s', (value) => {
    const raw = clone();
    raw.workoutVoice.confidenceThreshold = value;
    expect(() => parseTrainingRules(raw)).toThrow();
  });

  it('rejects an unknown key inside workoutVoice', () => {
    const extra = clone();
    (extra.workoutVoice as Record<string, unknown>).extra = true;
    expect(() => parseTrainingRules(extra)).toThrow();
  });
});

describe('assumedProfile rules', () => {
  it('pins what the plan loads assume about a person who has given no details', () => {
    expect(trainingRules.assumedProfile).toEqual({
      bodyWeightKg: 70,
      heightCm: 170,
      gender: 'other',
      activityLevel: 2,
      fitnessGoal: 'general',
      liftingExperience: 'beginner',
    });
  });

  it.each([99, 251])('rejects heightCm %s', (value) => {
    const raw = clone();
    raw.assumedProfile.heightCm = value;
    expect(() => parseTrainingRules(raw)).toThrow();
  });

  it.each([0, 6])('rejects activityLevel %s', (value) => {
    const raw = clone();
    (raw.assumedProfile as Record<string, unknown>).activityLevel = value;
    expect(() => parseTrainingRules(raw)).toThrow();
  });

  it.each([29, 151])('rejects bodyWeightKg %s', (value) => {
    const raw = clone();
    raw.assumedProfile.bodyWeightKg = value;
    expect(() => parseTrainingRules(raw)).toThrow();
  });

  it('rejects an unknown experience and an unknown key', () => {
    const experience = clone();
    experience.assumedProfile.liftingExperience = 'elite';
    expect(() => parseTrainingRules(experience)).toThrow();

    const extra = clone();
    (extra.assumedProfile as Record<string, unknown>).extra = 1;
    expect(() => parseTrainingRules(extra)).toThrow();
  });
});

describe('short session and comeback milestone rules', () => {
  it('pins the short session timings and quick session size', () => {
    expect(trainingRules.shortSession).toEqual({
      quickMaxExercises: 4,
      preparationSeconds: 120,
      setupSeconds: 30,
      setExecutionSeconds: 40,
      compoundRestSeconds: 90,
      isolationRestSeconds: 60,
      timeBudgetMinutes: [10, 20, 30],
    });
  });

  it('pins the comeback activity milestones', () => {
    expect(trainingRules.comebackMilestones).toEqual({
      weekShares: [0, 0.5, 1],
      activityTargets: [1, 5, 10, 20],
    });
  });

  it('refuses a quick comeback size of zero', () => {
    const raw = clone();
    raw.shortSession.quickMaxExercises = 0;
    expect(() => parseTrainingRules(raw)).toThrow();
  });

  it('refuses activity targets that do not strictly increase', () => {
    const raw = clone();
    raw.comebackMilestones.activityTargets = [1, 5, 5];
    expect(() => parseTrainingRules(raw)).toThrow();
  });

  it('refuses an empty activity target list', () => {
    const raw = clone();
    raw.comebackMilestones.activityTargets = [];
    expect(() => parseTrainingRules(raw)).toThrow();
  });
});

describe('trainingBalance rules', () => {
  it('pins the training balance window, points and marks', () => {
    expect(trainingRules.trainingBalance).toEqual({
      windowWeeks: 4,
      baselineWeeks: 4,
      maxLookbackWeeks: 16,
      recentDays: 28,
      minSessions: 3,
      minTrainedWeeks: 2,
      minIncludedGroups: 3,
      spread: { points: 50, fullShareOfAverage: 0.5 },
      sets: { points: 25, fullWeeklySets: { beginner: 4, intermediate: 6, advanced: 8 } },
      lifts: {
        points: 25,
        fullRatio: 0.95,
        zeroRatio: 0.8,
        cutAllowance: 0.05,
        minComparable: 2,
        maxReps: 15,
      },
      activity: { bonusPoints: 10, weeklyMinutes: 150, runMinuteWeight: 2 },
      bands: { strong: 80, solid: 60, moderate: 40 },
    });
  });

  it('refuses parts that do not add up to 100', () => {
    const raw = clone();
    raw.trainingBalance.spread.points = 60;
    expect(() => parseTrainingRules(raw)).toThrow();
  });

  it('refuses weekly sets that do not rise with experience', () => {
    const raw = clone();
    raw.trainingBalance.sets.fullWeeklySets.advanced = 5;
    expect(() => parseTrainingRules(raw)).toThrow();
  });

  it('refuses a cut allowance as large as the zero lift ratio', () => {
    const raw = clone();
    raw.trainingBalance.lifts.zeroRatio = 0.1;
    raw.trainingBalance.lifts.cutAllowance = 0.1;
    expect(() => parseTrainingRules(raw)).toThrow();
  });

  it('refuses bands that do not rise', () => {
    const raw = clone();
    raw.trainingBalance.bands.moderate = 70;
    expect(() => parseTrainingRules(raw)).toThrow();
  });

  it('refuses an unknown key inside trainingBalance', () => {
    const raw = clone();
    Object.assign(raw.trainingBalance, { surprise: 1 });
    expect(() => parseTrainingRules(raw)).toThrow();
  });
});
