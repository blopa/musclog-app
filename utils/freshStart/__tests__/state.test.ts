import {
  commitmentTracks,
  emptyFreshStartState,
  parseFreshStartState,
  serializeFreshStartState,
  stateForSeason,
} from '@/utils/freshStart/state';
import type { FreshStartState } from '@/utils/freshStart/types';

const training = { perWeek: 3, weekdays: [0, 2, 4], time: '07:30', remind: true };
const joined: FreshStartState = {
  seasonYear: 2027,
  status: 'joined',
  joinedAt: 1_700_000_000_000,
  training,
  food: { daysPerWeek: 5 },
};

describe('parseFreshStartState', () => {
  it('returns an empty state for missing, empty or garbage input', () => {
    expect(parseFreshStartState(null)).toEqual(emptyFreshStartState());
    expect(parseFreshStartState(undefined)).toEqual(emptyFreshStartState());
    expect(parseFreshStartState('')).toEqual(emptyFreshStartState());
    expect(parseFreshStartState('{not json')).toEqual(emptyFreshStartState());
    expect(parseFreshStartState('[]')).toEqual(emptyFreshStartState());
    expect(parseFreshStartState('"joined"')).toEqual(emptyFreshStartState());
  });

  it('returns a fresh object on every call', () => {
    const first = emptyFreshStartState();
    first.seasonYear = 2030;
    expect(emptyFreshStartState().seasonYear).toBe(0);
  });

  it('resets the whole state when any field is invalid', () => {
    const bad = { ...joined, seasonYear: 1999 };
    expect(parseFreshStartState(JSON.stringify(bad))).toEqual(emptyFreshStartState());
    expect(parseFreshStartState(JSON.stringify({ ...joined, status: 'maybe' }))).toEqual(
      emptyFreshStartState()
    );
  });

  it('rejects joined without a joinedAt', () => {
    expect(parseFreshStartState(JSON.stringify({ ...joined, joinedAt: null }))).toEqual(
      emptyFreshStartState()
    );
  });

  it('rejects joined with both plans null', () => {
    expect(parseFreshStartState(JSON.stringify({ ...joined, training: null, food: null }))).toEqual(
      emptyFreshStartState()
    );
  });

  it('rejects out-of-range perWeek and daysPerWeek', () => {
    const zeroPerWeek = { ...joined, training: { ...training, perWeek: 0 } };
    const tooManyPerWeek = { ...joined, training: { ...training, perWeek: 8 } };
    const tooManyFood = { ...joined, food: { daysPerWeek: 8 } };
    for (const state of [zeroPerWeek, tooManyPerWeek, tooManyFood]) {
      expect(parseFreshStartState(JSON.stringify(state))).toEqual(emptyFreshStartState());
    }
  });

  it('rejects a bad time', () => {
    const state = { ...joined, training: { ...training, time: '25:00' } };
    expect(parseFreshStartState(JSON.stringify(state))).toEqual(emptyFreshStartState());
  });

  it('rejects duplicate or out-of-range weekdays', () => {
    const duplicate = { ...joined, training: { ...training, weekdays: [1, 1] } };
    const outOfRange = { ...joined, training: { ...training, weekdays: [7] } };
    expect(parseFreshStartState(JSON.stringify(duplicate))).toEqual(emptyFreshStartState());
    expect(parseFreshStartState(JSON.stringify(outOfRange))).toEqual(emptyFreshStartState());
  });

  it('sorts weekdays ascending', () => {
    const state = { ...joined, training: { ...training, weekdays: [4, 0, 2] } };
    expect(parseFreshStartState(JSON.stringify(state)).training?.weekdays).toEqual([0, 2, 4]);
  });

  it('clears the plans and joinedAt for a dismissed season', () => {
    const dismissed = { ...joined, status: 'dismissed' };
    expect(parseFreshStartState(JSON.stringify(dismissed))).toEqual({
      seasonYear: 2027,
      status: 'dismissed',
      joinedAt: null,
      training: null,
      food: null,
    });
  });

  it('keeps the season for none and clears its commitment', () => {
    const none = { ...joined, status: 'none' };
    expect(parseFreshStartState(JSON.stringify(none))).toEqual({
      seasonYear: 2027,
      status: 'none',
      joinedAt: null,
      training: null,
      food: null,
    });
  });

  it('keeps a valid joined state unchanged', () => {
    expect(parseFreshStartState(JSON.stringify(joined))).toEqual(joined);
  });
});

describe('serializeFreshStartState', () => {
  it('round-trips a valid joined state', () => {
    expect(parseFreshStartState(serializeFreshStartState(joined))).toEqual(joined);
  });

  it('stores only a normalized state', () => {
    const unsorted = { ...joined, training: { ...training, weekdays: [6, 1] } };
    const stored = JSON.parse(serializeFreshStartState(unsorted)) as FreshStartState;
    expect(stored.training?.weekdays).toEqual([1, 6]);
  });

  it('stores an empty state for an invalid one', () => {
    const invalid = { ...joined, joinedAt: null };
    expect(parseFreshStartState(serializeFreshStartState(invalid))).toEqual(emptyFreshStartState());
  });
});

describe('stateForSeason', () => {
  it('returns the same state for its own season', () => {
    expect(stateForSeason(joined, 2027)).toBe(joined);
  });

  it('returns an empty state for another season', () => {
    expect(stateForSeason(joined, 2028)).toEqual(emptyFreshStartState());
  });
});

describe('commitmentTracks', () => {
  it('lists training first, then food', () => {
    expect(commitmentTracks({ training, food: { daysPerWeek: 2 } })).toEqual(['training', 'food']);
  });

  it('lists a single track', () => {
    expect(commitmentTracks({ training, food: null })).toEqual(['training']);
    expect(commitmentTracks({ training: null, food: { daysPerWeek: 2 } })).toEqual(['food']);
  });

  it('lists nothing without a plan', () => {
    expect(commitmentTracks({ training: null, food: null })).toEqual([]);
  });
});
