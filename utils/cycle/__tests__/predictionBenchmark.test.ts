import { buildCycleHistory } from '../cycleHistory';
import { evaluatePredictions } from '../historyAnalysis';
import {
  BENCHMARK_CONFIG,
  periodsFromLengths,
  seededRandom,
  SYNTHETIC_PROFILES,
} from './syntheticCycles';

const PEOPLE_PER_PROFILE = 40;
const CYCLES_PER_PERSON = 24;

interface ProfileResult {
  profile: string;
  checked: number;
  hitRate: number;
  meanErrorDays: number;
  meanWindowDays: number;
}

function runProfile(profileIndex: number): ProfileResult {
  const profile = SYNTHETIC_PROFILES[profileIndex];
  const random = seededRandom(1000 + profileIndex);
  let checked = 0;
  let hits = 0;
  let errorSum = 0;
  let windowSum = 0;

  for (let person = 0; person < PEOPLE_PER_PROFILE; person++) {
    const periods = periodsFromLengths(profile.lengths(random, CYCLES_PER_PERSON));
    const result = evaluatePredictions(periods, buildCycleHistory(periods), BENCHMARK_CONFIG);
    checked += result.checked;
    hits += result.hits;
    errorSum += (result.meanErrorDays ?? 0) * result.checked;
    windowSum += (result.meanWindowDays ?? 0) * result.checked;
  }

  return {
    profile: profile.id,
    checked,
    hitRate: hits / checked,
    meanErrorDays: errorSum / checked,
    meanWindowDays: windowSum / checked,
  };
}

const results = SYNTHETIC_PROFILES.map((_, index) => runProfile(index));
const byProfile = (id: string) => results.find((r) => r.profile === id)!;

if (process.env.CYCLE_BENCHMARK_REPORT) {
  // eslint-disable-next-line no-console
  console.table(
    results.map((r) => ({
      ...r,
      hitRate: r.hitRate.toFixed(3),
      meanErrorDays: r.meanErrorDays.toFixed(2),
      meanWindowDays: r.meanWindowDays.toFixed(2),
    }))
  );
}

const LIMITS: Record<string, { maxErrorDays: number; maxWindowDays: number }> = {
  regular: { maxErrorDays: 1.4, maxWindowDays: 6.2 },
  typical: { maxErrorDays: 2.6, maxWindowDays: 10.2 },
  variable: { maxErrorDays: 4.1, maxWindowDays: 14.1 },
  drifting: { maxErrorDays: 2.0, maxWindowDays: 8.0 },
  step_change: { maxErrorDays: 2.85, maxWindowDays: 10.0 },
  rare_outlier: { maxErrorDays: 3.0, maxWindowDays: 12.8 },
};

describe('next-period prediction benchmark', () => {
  it('checks every profile on enough predictions to mean something', () => {
    for (const result of results) {
      expect(result.checked).toBeGreaterThan(500);
    }
  });

  it.each(SYNTHETIC_PROFILES.map((p) => p.id))(
    'keeps %s accurate without widening the window',
    (id) => {
      const result = byProfile(id);
      expect(result.hitRate).toBeGreaterThanOrEqual(0.8);
      expect(result.meanErrorDays).toBeLessThanOrEqual(LIMITS[id].maxErrorDays);
      expect(result.meanWindowDays).toBeLessThanOrEqual(LIMITS[id].maxWindowDays);
    }
  );

  it('follows a lasting change faster than an unweighted median would', () => {
    expect(byProfile('step_change').meanErrorDays).toBeLessThan(2.9);
  });
});
