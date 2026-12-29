import programs from '@/data/workoutTemplatesData.json';
import type { LiftingExperience } from '@/database/models/User';
import { trainingRules } from '@/utils/rules/training';
import { parseExcludedGroups, serializeExcludedGroups } from '@/utils/trainingBalance/muscleGroups';
import { scoreTrainingBalance } from '@/utils/trainingBalance/scoreTrainingBalance';
import {
  TRAINING_BALANCE_GROUPS,
  type TrainingBalanceCardioEntry,
  type TrainingBalanceInput,
  type TrainingBalanceLiftsPart,
  type TrainingBalanceScored,
} from '@/utils/trainingBalance/types';

import { daysAgo, NOW, programEntries, setsFor, week, weeks } from './referencePrograms';

const base: Omit<TrainingBalanceInput, 'sets'> = {
  cardio: [],
  excludedWindows: [],
  easingBackIn: false,
  excludedGroups: [],
  experience: 'beginner',
  cutWindows: [],
  now: NOW,
};

const INCOMPLETE_PROGRAMS = ['Brolic Workout'];
const fourWeeks = [0, 1, 2, 3];
const eightWeeks = [0, 1, 2, 3, 4, 5, 6, 7];

function score(overrides: Partial<TrainingBalanceInput> & Pick<TrainingBalanceInput, 'sets'>) {
  return scoreTrainingBalance({ ...base, ...overrides });
}

function scored(
  overrides: Partial<TrainingBalanceInput> & Pick<TrainingBalanceInput, 'sets'>
): TrainingBalanceScored {
  const result = score(overrides);
  if (result.status !== 'scored') {
    throw new Error(`expected a score, got ${result.status}`);
  }

  return result;
}

function pointsOf(result: TrainingBalanceScored, id: 'spread' | 'sets'): number {
  return result.parts.find((part) => part.id === id)!.earnedPoints!;
}

function liftsOf(result: TrainingBalanceScored): TrainingBalanceLiftsPart {
  return result.parts.find((part): part is TrainingBalanceLiftsPart => part.id === 'lifts')!;
}

const fullBody = programEntries('Full Body (3-Day)');
const split = programEntries('5-Day Hypertrophy Split');
const chestAndArms = split.filter((entry) => entry.day === 1 || entry.day === 5);

function walk(days: number, minutes: number): TrainingBalanceCardioEntry {
  const startedAt = daysAgo(days, 8);

  return {
    startedAt,
    completedAt: startedAt + minutes * 60_000,
    activity: 'walk',
    distanceM: minutes * 80,
  };
}

describe('scoreTrainingBalance with the bundled programs', () => {
  it.each(
    programs
      .filter((program) => !INCOMPLETE_PROGRAMS.includes(program.__title))
      .map((program) => [program.__title, program.difficulty as LiftingExperience] as const)
  )('gives %s a near-full score at its own %s difficulty', (title, experience) => {
    const result = scored({ sets: weeks(programEntries(title), fourWeeks), experience });

    expect(result.score).toBeGreaterThanOrEqual(90);
  });

  it('never reaches the solid band on chest and arms alone', () => {
    for (const span of [fourWeeks, eightWeeks]) {
      expect(scored({ sets: weeks(chestAndArms, span) }).score).toBeLessThan(
        trainingRules.trainingBalance.bands.solid
      );
    }
  });

  it('names a muscle with no sets first', () => {
    expect(scored({ sets: weeks(chestAndArms, fourWeeks) }).suggestion).toEqual({
      kind: 'missing',
      group: 'back',
    });
  });

  it('suggests sets, not spread, when sets are what costs the points', () => {
    const setsPerSession: Record<string, number> = {
      pectoralis_major: 9,
      lats: 2,
      lateral_deltoid: 2,
      quadriceps: 2,
      hamstrings: 2,
      gluteus_medius: 2,
      biceps: 2,
      triceps: 2,
      calves: 2,
      rectus_abdominis: 1,
    };
    const [template] = setsFor(fullBody[0], daysAgo(0), 'template');
    const sets = fourWeeks.flatMap((back) =>
      Object.entries(setsPerSession).flatMap(([name, count]) =>
        Array.from({ length: count }, () => ({
          ...template,
          exerciseId: name,
          sessionId: `w${back}`,
          startedAt: daysAgo(back * 7),
          performedAt: daysAgo(back * 7),
          muscles: [{ name, role: 'primary' as const }],
        }))
      )
    );
    const result = scored({ sets: [...sets, ...sets.map((set) => ({ ...set, sessionId: 'x' }))] });
    const { spread, sets: setRules } = trainingRules.trainingBalance;

    expect(result.groups.some((group) => group.spreadCredit < 1)).toBe(true);
    expect(setRules.points - pointsOf(result, 'sets')).toBeGreaterThan(
      spread.points - pointsOf(result, 'spread')
    );
    expect(result.suggestion?.kind).toBe('sets');
  });

  it('suggests nothing once the lifting score reaches 100', () => {
    expect(scored({ sets: weeks(split, eightWeeks) }).suggestion).toBeNull();
  });
});

describe('experience', () => {
  const levels: LiftingExperience[] = ['beginner', 'intermediate', 'advanced'];
  const { fullWeeklySets } = trainingRules.trainingBalance.sets;
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const singleSets = fullBody.map((entry) => ({ ...entry, sets: 1 }));

  it('asks more sets of a scored week as it rises, without moving the spread', () => {
    const results = levels.map((experience) =>
      scored({ sets: weeks(singleSets, fourWeeks), experience })
    );

    expect(results.map((result) => result.weeklySetsTarget)).toEqual(
      levels.map((level) => fullWeeklySets[level])
    );
    const sets = results.map((result) => pointsOf(result, 'sets'));
    const spread = results.map((result) => pointsOf(result, 'spread'));
    expect(sets[1]).toBeLessThan(sets[0]);
    expect(sets[2]).toBeLessThan(sets[1]);
    expect(spread[1]).toBe(spread[0]);
    expect(spread[2]).toBe(spread[0]);
  });

  it('asks more sets of a building week as it rises, without moving the spread', () => {
    const results = levels.map((experience) => {
      const result = score({ sets: week(singleSets, 0), experience });
      if (result.status !== 'building') {
        throw new Error(`expected building, got ${result.status}`);
      }

      return result;
    });
    const setsCredit = results.map((result) => mean(result.groups.map((g) => g.setsCredit)));
    const spreadCredits = results.map((result) => result.groups.map((g) => g.spreadCredit));

    expect(results.map((result) => result.weeklySetsTarget)).toEqual(
      levels.map((level) => fullWeeklySets[level])
    );
    expect(setsCredit[1]).toBeLessThan(setsCredit[0]);
    expect(setsCredit[2]).toBeLessThan(setsCredit[1]);
    expect(spreadCredits[1]).toEqual(spreadCredits[0]);
    expect(spreadCredits[2]).toEqual(spreadCredits[0]);
  });
});

describe('breaks', () => {
  const steady = () => scored({ sets: weeks(fullBody, eightWeeks) }).score;

  it.each([2, 3, 5])('a break of %i weeks moves the score by five points at most', (gap) => {
    const before = weeks(
      fullBody,
      eightWeeks.map((back) => back + gap + 1)
    );
    const firstDayBack = fullBody.filter((entry) => entry.day === 1);

    for (const returned of [week(firstDayBack, 0), week(fullBody, 0)]) {
      const result = scored({ sets: [...before, ...returned] });
      expect(Math.abs(result.score - steady())).toBeLessThanOrEqual(5);
    }
  });

  it('keeps the same lifting score while days pass', () => {
    const sets = weeks(fullBody, eightWeeks);
    const later = scored({ sets, now: NOW + 20 * 86_400_000 });

    expect(later.score).toBe(steady());
  });

  it('drops lifting older than the lookback', () => {
    const sets = weeks(
      fullBody,
      fourWeeks.map((back) => back + trainingRules.trainingBalance.maxLookbackWeeks + 1)
    );

    expect(score({ sets }).status).toBe('hidden');
    expect(score({ sets, cardio: [walk(1, 30)] }).status).toBe('activity');
  });
});

describe('lifts', () => {
  const lighter = (kg: number, back: readonly number[]) =>
    back.flatMap((weeksBack) =>
      fullBody.flatMap((entry) =>
        setsFor(entry, daysAgo(weeksBack * 7 + 3 - entry.day), `w${weeksBack}d${entry.day}`, kg)
      )
    );

  it('are left out, not zero, without an earlier block', () => {
    const result = scored({ sets: weeks(fullBody, fourWeeks) });

    expect(liftsOf(result)).toMatchObject({ known: false, earnedPoints: null });
    expect(result.score).toBe(100);
  });

  it('keep full credit within five percent and lose it all at twenty percent', () => {
    const before = lighter(100, [4, 5, 6, 7]);
    const lifts = (kg: number) => {
      const result = liftsOf(scored({ sets: [...lighter(kg, fourWeeks), ...before] }));
      if (!result.known) {
        throw new Error('expected comparable lifts');
      }

      return result;
    };
    const full = lifts(96);

    expect(full.compared).toBeGreaterThan(1);
    expect(full.holding).toBe(full.compared);
    expect(lifts(87.5).earnedPoints).toBeCloseTo(trainingRules.trainingBalance.lifts.points / 2);
    expect(lifts(80).earnedPoints).toBeCloseTo(0);
  });

  describe('during a cut', () => {
    const loaded = (kg: number, back: readonly number[]) =>
      lighter(kg, back).filter((set) => set.equipmentType !== 'bodyweight');
    const overScoredWeeks = [{ from: daysAgo(27, 0), until: NOW + 1 }];

    const compare = (kg: number, cutWindows: TrainingBalanceInput['cutWindows'] = []) => {
      const sets = [...loaded(kg, fourWeeks), ...loaded(100, [4, 5, 6, 7])];
      const result = scored({ sets, cutWindows });
      const lifts = liftsOf(result);
      if (!lifts.known) {
        throw new Error('expected comparable lifts');
      }

      return { ...lifts, score: result.score };
    };

    it('keeps full credit for a drop to ninety percent', () => {
      const eased = compare(90, overScoredWeeks);

      expect(eased.easedForCut).toBe(true);
      expect(eased.holding).toBe(eased.compared);
      expect(eased.earnedPoints).toBeCloseTo(trainingRules.trainingBalance.lifts.points);
      expect(compare(90).holding).toBe(0);
    });

    it('still gives nothing for a drop to seventy-five percent', () => {
      const eased = compare(75, overScoredWeeks);

      expect(eased.earnedPoints).toBeCloseTo(0);
      expect(eased.holding).toBe(0);
    });

    it('does not change lifts that already had full credit', () => {
      const eased = compare(96, overScoredWeeks);
      const plain = compare(96);

      expect(plain.easedForCut).toBe(false);
      expect(eased.earnedPoints).toBe(plain.earnedPoints);
      expect(eased.score).toBe(plain.score);
    });

    it('ignores a cut that only covers the baseline weeks', () => {
      const before = [{ from: daysAgo(60, 0), until: daysAgo(27, 0) }];

      expect(compare(90, before)).toEqual(compare(90));
    });

    it('still eases after a cut that ended inside the scored weeks', () => {
      const ended = [{ from: daysAgo(60, 0), until: daysAgo(20, 0) }];

      expect(compare(90, ended)).toEqual(compare(90, overScoredWeeks));
    });
  });

  it('compare unloaded bodyweight lifts by reps and skip loaded ones', () => {
    const entries = [
      { exerciseSlug: 'Pullups', day: 1, sets: 3, reps: 8 },
      { exerciseSlug: 'Dips_-_Chest_Version', day: 1, sets: 3, reps: 8 },
    ];
    const at = (weeksBack: number, reps: number, kg: number) =>
      entries.flatMap((entry) =>
        setsFor({ ...entry, reps }, daysAgo(weeksBack * 7), `w${weeksBack}`).map((set) => ({
          ...set,
          weightKg: kg,
        }))
      );
    const earlier = [4, 5].flatMap((back) => at(back, 10, 0));
    const current = fourWeeks.flatMap((back) => at(back, 5, 0));

    const result = liftsOf(scored({ sets: [...current, ...earlier] }));
    expect(result).toEqual({
      id: 'lifts',
      known: true,
      maxPoints: trainingRules.trainingBalance.lifts.points,
      earnedPoints: 0,
      compared: 2,
      holding: 0,
      easedForCut: false,
    });

    const weighted = fourWeeks.flatMap((back) => at(back, 5, 10));
    expect(liftsOf(scored({ sets: [...weighted, ...earlier] }))).toMatchObject({ known: false });
  });
});

describe('runs and walks', () => {
  it('never lower the score', () => {
    let seed = 7;
    const random = (max: number) => {
      seed = (seed * 16807) % 2147483647;
      return seed % max;
    };
    const programsToTry = [fullBody, chestAndArms, split];

    for (let round = 0; round < 150; round += 1) {
      const sets = weeks(programsToTry[round % programsToTry.length], fourWeeks);
      const cardio = Array.from({ length: random(8) }, () => ({
        ...walk(random(40), random(120)),
        activity: random(2) ? ('run' as const) : ('walk' as const),
      }));
      const extra = walk(random(28), random(90));

      const without = scored({ sets, cardio });
      const withOne = scored({ sets, cardio: [...cardio, extra] });
      expect(withOne.score).toBeGreaterThanOrEqual(without.score);
    }
  });

  it('add up to ten points at 150 minutes a week, running counting double', () => {
    const sets = weeks(chestAndArms, fourWeeks);
    const lifting = scored({ sets }).score;
    const minutes = trainingRules.trainingBalance.activity.weeklyMinutes * 4;
    const walking = scored({ sets, cardio: [walk(2, minutes)] });
    const running = scored({ sets, cardio: [{ ...walk(2, minutes / 2), activity: 'run' }] });

    expect(walking.bonusPoints).toBe(trainingRules.trainingBalance.activity.bonusPoints);
    expect(running.bonusPoints).toBe(walking.bonusPoints);
    expect(walking.score).toBeGreaterThan(lifting);
  });

  it('show a summary and no score to someone who mostly walks', () => {
    const result = score({ sets: [], cardio: [walk(1, 30), walk(3, 40), walk(3, 0)] });

    expect(result).toEqual({
      status: 'activity',
      activity: {
        sessions: 3,
        days: 2,
        minutes: 70,
        distanceM: 5600,
        weeklyMinutes: 17.5,
      },
    });
  });
});

describe('states', () => {
  it('builds up before three sessions across two weeks', () => {
    const day = fullBody.filter((entry) => entry.day === 1);
    const oneWeek = week(fullBody, 0);

    expect(score({ sets: week(day, 0) })).toMatchObject({
      status: 'building',
      sessions: 1,
      trainedWeeks: 1,
    });
    expect(score({ sets: oneWeek })).toMatchObject({ status: 'building', trainedWeeks: 1 });
    expect(score({ sets: [...oneWeek, ...week(day, 1)] }).status).toBe('scored');
  });

  it('is hidden when nothing was logged recently', () => {
    expect(score({ sets: [] }).status).toBe('hidden');
    expect(score({ sets: weeks(fullBody, [5, 6, 7, 8]) }).status).toBe('hidden');
  });

  it('shows no score while easing back in', () => {
    expect(score({ sets: weeks(fullBody, fourWeeks), easingBackIn: true })).toEqual({
      status: 'easing',
    });
  });

  it('ignores lighter and comeback weeks entirely', () => {
    const steady = weeks(chestAndArms, [0, 2, 3, 4]);
    const light = week(fullBody, 1);
    const excludedWindows = [{ from: daysAgo(13, 0), until: daysAgo(6, 0) }];

    expect(scored({ sets: [...steady, ...light], excludedWindows })).toEqual(
      scored({ sets: steady })
    );
    expect(scored({ sets: [...steady, ...light] }).score).toBeGreaterThan(
      scored({ sets: steady }).score
    );
  });

  it('leaves out a muscle group from the score and the suggestion', () => {
    const sets = weeks(chestAndArms, fourWeeks);
    const all = scored({ sets });
    const without = scored({ sets, excludedGroups: ['back', 'quads'] });

    expect(without.groups.map((group) => group.group)).toEqual(
      TRAINING_BALANCE_GROUPS.filter((group) => group !== 'back' && group !== 'quads')
    );
    expect(without.score).toBeGreaterThan(all.score);
    expect(without.suggestion).toEqual({ kind: 'missing', group: 'hamstrings' });
  });

  it('keeps at least three groups in', () => {
    const everything = serializeExcludedGroups([...TRAINING_BALANCE_GROUPS]);

    expect(parseExcludedGroups(everything)).toHaveLength(
      TRAINING_BALANCE_GROUPS.length - trainingRules.trainingBalance.minIncludedGroups
    );
    expect(parseExcludedGroups('nonsense,calves,calves')).toEqual(['calves']);
    expect(parseExcludedGroups('')).toEqual([]);
  });
});
