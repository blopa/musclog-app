import { buildSessionBlocks, type SessionBlock } from '@/components/workout/session/sessionModel';
import { MAX_REST_SECONDS, MIN_REST_SECONDS } from '@/constants/restTimer';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import { MAX_NOTE_LENGTH } from '@/utils/noteText';
import {
  buildVoiceLogSetDraft,
  findNextUnresolvedRow,
  mergeVoiceSessionNote,
  planNextExercise,
  planRestTimerAction,
} from '@/utils/workoutVoice/sessionAction';

const makeSet = (fields: Partial<EnrichedWorkoutLogSet> = {}): EnrichedWorkoutLogSet =>
  ({
    id: 's1',
    logExerciseId: 'le-1',
    exerciseId: 'bench',
    setOrder: 1,
    weight: 60,
    reps: 10,
    repsInReserve: 2,
    rirRecorded: true,
    difficultyLevel: 8,
    partials: 0,
    completionStatus: 'planned',
    setType: 'normal',
    isSkipped: false,
    ...fields,
  }) as EnrichedWorkoutLogSet;

const makeBlock = (sets: EnrichedWorkoutLogSet[]): SessionBlock => buildSessionBlocks(sets)[0];

describe('findNextUnresolvedRow', () => {
  it('picks the first planned row, skipping performed and skipped rows', () => {
    const block = makeBlock([
      makeSet({ id: 's1', setOrder: 1, completionStatus: 'performed' }),
      makeSet({ id: 's2', setOrder: 2, completionStatus: 'skipped' }),
      makeSet({ id: 's3', setOrder: 3, completionStatus: 'planned' }),
      makeSet({ id: 's4', setOrder: 4, completionStatus: 'planned' }),
    ]);

    expect(findNextUnresolvedRow(block)?.set.id).toBe('s3');
  });

  it('returns null when every row is resolved or when block is undefined', () => {
    const resolvedBlock = makeBlock([
      makeSet({ id: 's1', setOrder: 1, completionStatus: 'performed' }),
      makeSet({ id: 's2', setOrder: 2, completionStatus: 'skipped' }),
    ]);

    expect(findNextUnresolvedRow(resolvedBlock)).toBeNull();
    expect(findNextUnresolvedRow(undefined)).toBeNull();
  });
});

describe('buildVoiceLogSetDraft', () => {
  it('lets spoken kg win over an imperial exercise when all 3 slots are spoken', () => {
    const result = buildVoiceLogSetDraft({
      set: makeSet({ weight: 100, reps: 5, rirRecorded: false, difficultyLevel: undefined }),
      existingDraft: undefined,
      slots: { weight: { value: 82.5, unit: 'kg' }, reps: 8, rir: 2 },
      exerciseUnits: 'imperial',
      locale: 'en-US',
    });

    expect(result).toEqual({
      units: 'metric',
      draft: {
        weight: '82.5',
        weightUnits: 'metric',
        weightLocale: 'en-US',
        reps: '8',
        rir: '2',
        rpe: '8',
        partials: '0',
      },
    });
  });

  it('lets spoken lb win over a metric exercise when all 3 slots are spoken', () => {
    const result = buildVoiceLogSetDraft({
      set: makeSet({ weight: 60, reps: 10, rirRecorded: false, difficultyLevel: undefined }),
      existingDraft: undefined,
      slots: { weight: { value: 185, unit: 'lb' }, reps: 6, rir: 1 },
      exerciseUnits: 'metric',
      locale: 'en-US',
    });

    expect(result).toEqual({
      units: 'imperial',
      draft: {
        weight: '185',
        weightUnits: 'imperial',
        weightLocale: 'en-US',
        reps: '6',
        rir: '1',
        rpe: '9',
        partials: '0',
      },
    });
  });

  it('uses exerciseUnits when spoken weight has no unit', () => {
    const metricResult = buildVoiceLogSetDraft({
      set: makeSet(),
      existingDraft: undefined,
      slots: { weight: { value: 90, unit: null }, reps: 8, rir: 2 },
      exerciseUnits: 'metric',
      locale: 'en-US',
    });
    expect(metricResult.units).toBe('metric');
    expect(metricResult.draft.weight).toBe('90');
    expect(metricResult.draft.weightUnits).toBe('metric');

    const imperialResult = buildVoiceLogSetDraft({
      set: makeSet(),
      existingDraft: undefined,
      slots: { weight: { value: 205, unit: null }, reps: 8, rir: 2 },
      exerciseUnits: 'imperial',
      locale: 'en-US',
    });
    expect(imperialResult.units).toBe('imperial');
    expect(imperialResult.draft.weight).toBe('205');
    expect(imperialResult.draft.weightUnits).toBe('imperial');
  });

  it('updates only reps and preserves set values for weight and effort', () => {
    const result = buildVoiceLogSetDraft({
      set: makeSet({
        weight: 80,
        reps: 10,
        repsInReserve: 3,
        rirRecorded: true,
        difficultyLevel: 7,
      }),
      existingDraft: undefined,
      slots: { weight: null, reps: 12, rir: null },
      exerciseUnits: 'metric',
      locale: 'en-US',
    });

    expect(result).toEqual({
      units: 'metric',
      draft: {
        weight: '80',
        reps: '12',
        rir: '3',
        rpe: '7',
        partials: '0',
      },
    });
  });

  it('updates only weight and preserves set values for reps and effort', () => {
    const result = buildVoiceLogSetDraft({
      set: makeSet({
        weight: 100,
        reps: 5,
        repsInReserve: 2,
        rirRecorded: true,
        difficultyLevel: 8,
      }),
      existingDraft: undefined,
      slots: { weight: { value: 225, unit: null }, reps: null, rir: null },
      exerciseUnits: 'imperial',
      locale: 'en-US',
    });

    expect(result).toEqual({
      units: 'imperial',
      draft: {
        weight: '225',
        weightUnits: 'imperial',
        weightLocale: 'en-US',
        reps: '5',
        rir: '2',
        rpe: '8',
        partials: '0',
      },
    });
  });

  it('updates only RIR and links RPE via linkEffortPatch while keeping weight and reps', () => {
    const failureResult = buildVoiceLogSetDraft({
      set: makeSet({ weight: 75, reps: 9, rirRecorded: false, difficultyLevel: undefined }),
      existingDraft: undefined,
      slots: { weight: null, reps: null, rir: 0 },
      exerciseUnits: 'metric',
      locale: 'en-US',
    });
    expect(failureResult).toEqual({
      units: 'metric',
      draft: {
        weight: '75',
        reps: '9',
        rir: '0',
        rpe: '10',
        partials: '0',
      },
    });

    const lightResult = buildVoiceLogSetDraft({
      set: makeSet({ weight: 75, reps: 9, rirRecorded: false, difficultyLevel: undefined }),
      existingDraft: undefined,
      slots: { weight: null, reps: null, rir: 9 },
      exerciseUnits: 'metric',
      locale: 'en-US',
    });
    expect(lightResult.draft.rir).toBe('9');
    expect(lightResult.draft.rpe).toBe('1');
  });

  it('preserves existingDraft edits on unspoken fields', () => {
    const existingDraft: Partial<SessionDraft> = {
      weight: '85',
      weightUnits: 'metric',
      weightLocale: 'en-US',
      rir: '1',
      rpe: '9',
      partials: '2',
    };

    const result = buildVoiceLogSetDraft({
      set: makeSet({ weight: 60, reps: 10, repsInReserve: 3, rirRecorded: true, partials: 0 }),
      existingDraft,
      slots: { weight: null, reps: 11, rir: null },
      exerciseUnits: 'metric',
      locale: 'en-US',
    });

    expect(result).toEqual({
      units: 'metric',
      draft: {
        weight: '85',
        weightUnits: 'metric',
        weightLocale: 'en-US',
        reps: '11',
        rir: '1',
        rpe: '9',
        partials: '2',
      },
    });
  });

  it('reconciles existingDraft weight when unit or locale differs and weight is not spoken', () => {
    const existingDraft: Partial<SessionDraft> = {
      weight: '100',
      weightUnits: 'metric',
      weightLocale: 'en-US',
      reps: '8',
    };

    const result = buildVoiceLogSetDraft({
      set: makeSet({ weight: 60, reps: 10, rirRecorded: false, difficultyLevel: undefined }),
      existingDraft,
      slots: { weight: null, reps: null, rir: 2 },
      exerciseUnits: 'imperial',
      locale: 'en-US',
    });

    expect(result).toEqual({
      units: 'imperial',
      draft: {
        weight: '220.5',
        weightUnits: 'imperial',
        weightLocale: 'en-US',
        reps: '8',
        rir: '2',
        rpe: '8',
        partials: '0',
      },
    });
  });

  it('formats decimals using the provided locale', () => {
    const deResult = buildVoiceLogSetDraft({
      set: makeSet({ weight: 80, reps: 8, rirRecorded: false, difficultyLevel: undefined }),
      existingDraft: undefined,
      slots: { weight: { value: 82.5, unit: 'kg' }, reps: 8, rir: 1.5 },
      exerciseUnits: 'metric',
      locale: 'de-DE',
    });

    expect(deResult.draft).toMatchObject({
      weight: '82,5',
      weightUnits: 'metric',
      weightLocale: 'de-DE',
      reps: '8',
      rir: '1,5',
      rpe: '8,5',
    });

    const enResult = buildVoiceLogSetDraft({
      set: makeSet({ weight: 80, reps: 8, rirRecorded: false, difficultyLevel: undefined }),
      existingDraft: undefined,
      slots: { weight: { value: 82.5, unit: 'kg' }, reps: 8, rir: 1.5 },
      exerciseUnits: 'metric',
      locale: 'en-US',
    });

    expect(enResult.draft).toMatchObject({
      weight: '82.5',
      weightUnits: 'metric',
      weightLocale: 'en-US',
      reps: '8',
      rir: '1.5',
      rpe: '8.5',
    });
  });
});

describe('mergeVoiceSessionNote', () => {
  it('returns the normalized spoken note when existing note is empty or missing', () => {
    expect(mergeVoiceSessionNote(undefined, '  Felt strong today  ')).toBe('Felt strong today');
    expect(mergeVoiceSessionNote(null, '  Left shoulder tight\n')).toBe('Left shoulder tight');
    expect(mergeVoiceSessionNote('   ', 'Bench moved fast')).toBe('Bench moved fast');
  });

  it('joins an existing note and spoken note with a newline and respects MAX_NOTE_LENGTH', () => {
    expect(mergeVoiceSessionNote('  Warmup felt slow  ', '  Top set moved well  ')).toBe(
      'Warmup felt slow\nTop set moved well'
    );

    const existing = 'a'.repeat(MAX_NOTE_LENGTH - 5);
    const merged = mergeVoiceSessionNote(existing, '0123456789');
    expect(merged).toHaveLength(MAX_NOTE_LENGTH);
    expect(merged).toBe(`${existing}\n0123`);
  });

  it('preserves the normalized existing note when spoken note is whitespace-only', () => {
    expect(mergeVoiceSessionNote('  Keep elbows tucked  ', '   \n\t  ')).toBe('Keep elbows tucked');
    expect(mergeVoiceSessionNote(undefined, '   ')).toBe('');
  });
});

describe('planNextExercise', () => {
  it('moves to the next block with unresolvedCount 0 when all sets in current block are resolved', () => {
    const blocks = buildSessionBlocks([
      makeSet({ id: 'a1', logExerciseId: 'le-1', setOrder: 1, completionStatus: 'performed' }),
      makeSet({ id: 'a2', logExerciseId: 'le-1', setOrder: 2, completionStatus: 'skipped' }),
      makeSet({ id: 'b1', logExerciseId: 'le-2', exerciseId: 'row', setOrder: 3 }),
    ]);

    expect(planNextExercise(blocks, blocks[0])).toEqual({
      kind: 'move',
      nextBlock: blocks[1],
      unresolvedCount: 0,
    });
  });

  it('reports how many planned sets remain in the current block when moving to the next block', () => {
    const blocks = buildSessionBlocks([
      makeSet({ id: 'a1', logExerciseId: 'le-1', setOrder: 1, completionStatus: 'performed' }),
      makeSet({ id: 'a2', logExerciseId: 'le-1', setOrder: 2, completionStatus: 'planned' }),
      makeSet({ id: 'a3', logExerciseId: 'le-1', setOrder: 3, completionStatus: 'planned' }),
      makeSet({ id: 'b1', logExerciseId: 'le-2', exerciseId: 'row', setOrder: 4 }),
    ]);

    expect(planNextExercise(blocks, blocks[0])).toEqual({
      kind: 'move',
      nextBlock: blocks[1],
      unresolvedCount: 2,
    });
  });

  it('returns alreadyLast on the final exercise or when currentBlock is missing', () => {
    const blocks = buildSessionBlocks([
      makeSet({ id: 'a1', logExerciseId: 'le-1', setOrder: 1 }),
      makeSet({ id: 'b1', logExerciseId: 'le-2', exerciseId: 'row', setOrder: 2 }),
    ]);
    const unknownBlock = makeBlock([makeSet({ id: 'c1', logExerciseId: 'le-unknown' })]);

    expect(planNextExercise(blocks, blocks[1])).toEqual({ kind: 'alreadyLast' });
    expect(planNextExercise(blocks, undefined)).toEqual({ kind: 'alreadyLast' });
    expect(planNextExercise(blocks, unknownBlock)).toEqual({ kind: 'alreadyLast' });
    expect(planNextExercise([], undefined)).toEqual({ kind: 'alreadyLast' });
  });
});

describe('planRestTimerAction', () => {
  const baseState = {
    resting: false,
    restSeconds: 0,
    setRestSeconds: 90,
    defaultRest: 120,
  };

  it('handles skip depending on whether rest timer is active', () => {
    expect(planRestTimerAction({ action: 'skip' }, { ...baseState, resting: true })).toEqual({
      kind: 'skip',
    });
    expect(planRestTimerAction({ action: 'skip' }, { ...baseState, resting: false })).toEqual({
      kind: 'noActiveRest',
    });
  });

  it('starts with explicit seconds or falls back to positive setRestSeconds then defaultRest', () => {
    expect(planRestTimerAction({ action: 'start', seconds: 45 }, baseState)).toEqual({
      kind: 'start',
      seconds: 45,
    });

    expect(
      planRestTimerAction({ action: 'start', seconds: null }, { ...baseState, setRestSeconds: 75 })
    ).toEqual({ kind: 'start', seconds: 75 });

    expect(
      planRestTimerAction(
        { action: 'start', seconds: null },
        { ...baseState, setRestSeconds: null }
      )
    ).toEqual({ kind: 'start', seconds: 120 });

    expect(
      planRestTimerAction({ action: 'start', seconds: null }, { ...baseState, setRestSeconds: 0 })
    ).toEqual({ kind: 'start', seconds: 120 });
  });

  it('adjusts active rest and clamps nextSeconds to at least 1', () => {
    expect(
      planRestTimerAction(
        { action: 'adjust', deltaSeconds: 30 },
        { ...baseState, resting: true, restSeconds: 45 }
      )
    ).toEqual({
      kind: 'adjust',
      deltaSeconds: 30,
      nextSeconds: 75,
    });

    expect(
      planRestTimerAction(
        { action: 'adjust', deltaSeconds: -30 },
        { ...baseState, resting: true, restSeconds: 10 }
      )
    ).toEqual({
      kind: 'adjust',
      deltaSeconds: -30,
      nextSeconds: 1,
    });
  });

  it('starts clamped rest on positive adjust while idle, and reports noActiveRest on non-positive adjust while idle', () => {
    expect(
      planRestTimerAction({ action: 'adjust', deltaSeconds: 45 }, { ...baseState, resting: false })
    ).toEqual({ kind: 'start', seconds: 45 });

    expect(
      planRestTimerAction({ action: 'adjust', deltaSeconds: 1 }, { ...baseState, resting: false })
    ).toEqual({ kind: 'start', seconds: MIN_REST_SECONDS });

    expect(
      planRestTimerAction(
        { action: 'adjust', deltaSeconds: MAX_REST_SECONDS + 500 },
        { ...baseState, resting: false }
      )
    ).toEqual({ kind: 'start', seconds: MAX_REST_SECONDS });

    expect(
      planRestTimerAction({ action: 'adjust', deltaSeconds: -15 }, { ...baseState, resting: false })
    ).toEqual({ kind: 'noActiveRest' });

    expect(
      planRestTimerAction({ action: 'adjust', deltaSeconds: 0 }, { ...baseState, resting: false })
    ).toEqual({ kind: 'noActiveRest' });
  });
});
