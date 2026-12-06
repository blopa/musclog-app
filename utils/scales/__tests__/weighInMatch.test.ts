import { nutritionRules } from '@/utils/rules/nutrition';
import {
  classifyDuplicate,
  findDuplicateReading,
  findMatchingMetric,
  ledgerRowBlocks,
  metricMatchTolerance,
  metricQueryRange,
  metricRowBlocks,
  withinTolerance,
  type IncomingReading,
  type LedgerRow,
  type MetricRow,
} from '@/utils/scales/weighInMatch';

const rules = nutritionRules.scale;
const MIN = 60_000;
const T0 = 1_700_000_000_000;

function reading(overrides: Partial<IncomingReading> = {}): IncomingReading {
  return {
    deviceId: 'scale-a',
    measuredAt: T0,
    weightKg: 82.4,
    memoryKey: null,
    fromMemory: false,
    ...overrides,
  };
}

function row(overrides: Partial<LedgerRow> = {}): LedgerRow {
  return {
    id: 'r1',
    deviceId: 'scale-a',
    measuredAt: T0,
    weightKg: 82.4,
    memoryKey: null,
    deleted: false,
    deletedAt: null,
    ...overrides,
  };
}

function metric(overrides: Partial<MetricRow> = {}): MetricRow {
  return {
    id: 'm1',
    measuredAt: T0,
    value: 82.4,
    deleted: false,
    deletedAt: null,
    scaleReadingId: null,
    ...overrides,
  };
}

describe('withinTolerance', () => {
  it('accepts float noise at the limit', () => {
    expect(withinTolerance(82.4 - 82.3, 0.1)).toBe(true);
    expect(withinTolerance(0.1000000000000085, 0.1)).toBe(true);
  });

  it('rejects a delta above the limit and uses magnitude', () => {
    expect(withinTolerance(0.11, 0.1)).toBe(false);
    expect(withinTolerance(-0.1, 0.1)).toBe(true);
  });
});

describe('metricMatchTolerance', () => {
  it('reads the weight and body fat tolerances from the rules', () => {
    expect(metricMatchTolerance('weight', rules)).toBe(rules.duplicate.metricDeltaKg);
    expect(metricMatchTolerance('bodyFat', rules)).toBe(rules.duplicate.metricBodyFatDeltaPercent);
  });
});

describe('metricQueryRange', () => {
  it('spans the metric window on both sides', () => {
    const windowMs = rules.duplicate.metricWindowMinutes * MIN;

    expect(metricQueryRange(T0, rules)).toEqual({ fromMs: T0 - windowMs, toMs: T0 + windowMs });
  });
});

describe('findDuplicateReading', () => {
  const windowMs = rules.duplicate.sameScaleWindowMinutes * MIN;
  const deltaKg = rules.duplicate.sameScaleDeltaKg;

  it('matches the same device inside the window and delta', () => {
    const match = row();

    expect(
      findDuplicateReading(reading({ measuredAt: T0 + 60_000, weightKg: 82.5 }), [match], rules)
    ).toBe(match);
  });

  it('does not match just outside the time window', () => {
    expect(
      findDuplicateReading(reading({ measuredAt: T0 + windowMs + 1 }), [row()], rules)
    ).toBeNull();
  });

  it('does not match just outside the weight delta', () => {
    expect(findDuplicateReading(reading({ weightKg: 82.4 + 0.11 }), [row()], rules)).toBeNull();
  });

  it('matches exactly at both limits', () => {
    const match = row({ weightKg: 82.4 });

    expect(
      findDuplicateReading(
        reading({ measuredAt: T0 + windowMs, weightKg: 82.4 + deltaKg }),
        [match],
        rules
      )
    ).toBe(match);
  });

  it('matches the float case 82.4 against 82.3', () => {
    const match = row({ weightKg: 82.3 });

    expect(findDuplicateReading(reading({ weightKg: 82.4 }), [match], rules)).toBe(match);
  });

  it('never matches across devices', () => {
    expect(findDuplicateReading(reading({ deviceId: 'scale-b' }), [row()], rules)).toBeNull();
  });

  it('still matches a soft-deleted ledger row', () => {
    const match = row({ deleted: true });

    expect(findDuplicateReading(reading(), [match], rules)).toBe(match);
  });

  it('matches by memory key regardless of time and weight when fromMemory', () => {
    const match = row({ memoryKey: 'mem-1', measuredAt: T0 - 10 * 60 * MIN, weightKg: 60 });

    expect(
      findDuplicateReading(
        reading({ fromMemory: true, memoryKey: 'mem-1', measuredAt: T0, weightKg: 90 }),
        [match],
        rules
      )
    ).toBe(match);
  });

  it('ignores a memory key on a live reading', () => {
    const match = row({ memoryKey: 'mem-1', measuredAt: T0 - 10 * 60 * MIN, weightKg: 60 });

    expect(
      findDuplicateReading(
        reading({ fromMemory: false, memoryKey: 'mem-1', measuredAt: T0, weightKg: 90 }),
        [match],
        rules
      )
    ).toBeNull();
  });

  it('returns the nearest candidate in time', () => {
    const far = row({ id: 'far', measuredAt: T0 - 120_000 });
    const near = row({ id: 'near', measuredAt: T0 - 30_000 });

    expect(findDuplicateReading(reading(), [far, near], rules)).toBe(near);
  });

  it('prefers the non-deleted row on an equal distance', () => {
    const deleted = row({ id: 'deleted', measuredAt: T0 - 60_000, deleted: true });
    const live = row({ id: 'live', measuredAt: T0 + 60_000 });

    expect(findDuplicateReading(reading(), [deleted, live], rules)).toBe(live);
  });

  it('returns the first candidate on a full tie', () => {
    const first = row({ id: 'first', measuredAt: T0 - 60_000 });
    const second = row({ id: 'second', measuredAt: T0 + 60_000 });

    expect(findDuplicateReading(reading(), [first, second], rules)).toBe(first);
  });
});

describe('findMatchingMetric', () => {
  const windowMs = rules.duplicate.metricWindowMinutes * MIN;

  it('matches a weight row inside the window and delta', () => {
    const match = metric();

    expect(
      findMatchingMetric({ measuredAt: T0 + 5 * MIN, value: 82.5 }, [match], 'weight', rules)
    ).toBe(match);
  });

  it('matches at the weight limits and rejects beyond them', () => {
    expect(
      findMatchingMetric(
        { measuredAt: T0 + windowMs, value: 82.4 + rules.duplicate.metricDeltaKg },
        [metric()],
        'weight',
        rules
      )
    ).not.toBeNull();
    expect(
      findMatchingMetric(
        { measuredAt: T0 + windowMs + 1, value: 82.4 },
        [metric()],
        'weight',
        rules
      )
    ).toBeNull();
    expect(
      findMatchingMetric({ measuredAt: T0, value: 82.4 + 0.11 }, [metric()], 'weight', rules)
    ).toBeNull();
  });

  it('matches body fat within 0.2 percent and rejects beyond it', () => {
    const body = metric({ value: 18.0 });

    expect(findMatchingMetric({ measuredAt: T0, value: 18.2 }, [body], 'bodyFat', rules)).toBe(
      body
    );
    expect(
      findMatchingMetric({ measuredAt: T0, value: 18.25 }, [body], 'bodyFat', rules)
    ).toBeNull();
  });

  it('matches deleted metric rows', () => {
    const deleted = metric({ deleted: true });

    expect(findMatchingMetric({ measuredAt: T0, value: 82.4 }, [deleted], 'weight', rules)).toBe(
      deleted
    );
  });

  it('returns the nearest metric in time', () => {
    const far = metric({ id: 'far', measuredAt: T0 - 8 * MIN });
    const near = metric({ id: 'near', measuredAt: T0 - MIN });

    expect(findMatchingMetric({ measuredAt: T0, value: 82.4 }, [far, near], 'weight', rules)).toBe(
      near
    );
  });
});

describe('ledgerRowBlocks', () => {
  const undoWindowMs = rules.duplicate.undoRepeatSeconds * 1000;
  const undone = (deletedAt: number) => row({ deleted: true, deletedAt });

  it('blocks a live row', () => {
    expect(ledgerRowBlocks(row(), reading(), rules)).toBe(true);
  });

  it('blocks a repeat inside the undo window', () => {
    expect(ledgerRowBlocks(undone(T0), reading({ measuredAt: T0 + undoWindowMs - 1 }), rules)).toBe(
      true
    );
  });

  it('ignores a repeat at or after the undo window', () => {
    expect(ledgerRowBlocks(undone(T0), reading({ measuredAt: T0 + undoWindowMs }), rules)).toBe(
      false
    );
  });

  it('always blocks a replayed memory reading', () => {
    expect(
      ledgerRowBlocks(undone(T0), reading({ fromMemory: true, measuredAt: T0 + 60 * MIN }), rules)
    ).toBe(true);
  });
});

describe('metricRowBlocks', () => {
  const undoWindowMs = rules.duplicate.undoRepeatSeconds * 1000;
  const undoneScale = (deletedAt: number) =>
    metric({ deleted: true, deletedAt, scaleReadingId: 'reading-1' });

  it('blocks a live metric', () => {
    expect(metricRowBlocks(metric(), { measuredAt: T0, fromMemory: false }, rules)).toBe(true);
  });

  it('ignores a scale-written deleted metric outside the undo window', () => {
    expect(
      metricRowBlocks(undoneScale(T0), { measuredAt: T0 + undoWindowMs, fromMemory: false }, rules)
    ).toBe(false);
  });

  it('blocks a scale-written deleted metric inside the undo window', () => {
    expect(
      metricRowBlocks(
        undoneScale(T0),
        { measuredAt: T0 + undoWindowMs - 1, fromMemory: false },
        rules
      )
    ).toBe(true);
  });

  it('keeps blocking a deleted manual metric outside the undo window', () => {
    expect(
      metricRowBlocks(
        metric({ deleted: true, deletedAt: T0 }),
        { measuredAt: T0 + 60 * MIN, fromMemory: false },
        rules
      )
    ).toBe(true);
  });

  it('always blocks for a replayed memory reading', () => {
    expect(
      metricRowBlocks(undoneScale(T0), { measuredAt: T0 + 60 * MIN, fromMemory: true }, rules)
    ).toBe(true);
  });
});

describe('classifyDuplicate', () => {
  it('reports a reading match as a reading duplicate', () => {
    expect(classifyDuplicate(row(), null)).toEqual({ kind: 'duplicate', of: 'reading' });
  });

  it('reports a live metric match as a metric duplicate', () => {
    expect(classifyDuplicate(null, metric())).toEqual({ kind: 'duplicate', of: 'metric' });
  });

  it('reports a deleted metric match as a deleted-metric duplicate', () => {
    expect(classifyDuplicate(null, metric({ deleted: true }))).toEqual({
      kind: 'duplicate',
      of: 'deletedMetric',
    });
  });

  it('prefers a reading match over a metric match', () => {
    expect(classifyDuplicate(row(), metric({ deleted: true }))).toEqual({
      kind: 'duplicate',
      of: 'reading',
    });
  });

  it('returns null when nothing matches', () => {
    expect(classifyDuplicate(null, null)).toBeNull();
  });
});
