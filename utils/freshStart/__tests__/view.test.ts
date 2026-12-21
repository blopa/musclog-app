import { freshStartWindow } from '@/utils/freshStart/season';
import { freshStartView, type FreshStartViewInput } from '@/utils/freshStart/view';
import type { FreshStartHabits, FreshStartState } from '@/utils/freshStart/types';

const habit = (established: boolean) => ({
  established,
  weeklyCounts: [],
  suggestion: 3,
  suggestionFromHistory: false,
});

const habits = (training = false, food = false): FreshStartHabits => ({
  training: habit(training),
  food: habit(food),
});

const NO_STATE: FreshStartState = {
  seasonYear: 0,
  status: 'none',
  joinedAt: null,
  training: null,
  food: null,
};

const joined = (overrides: Partial<FreshStartState> = {}): FreshStartState => ({
  seasonYear: 2026,
  status: 'joined',
  joinedAt: new Date(2026, 11, 28).getTime(),
  training: { perWeek: 3, weekdays: [0, 2, 4], time: '18:00', remind: false },
  food: { daysPerWeek: 5 },
  ...overrides,
});

const offerWindow = freshStartWindow(new Date(2026, 11, 27));
const joinedOnlyWindow = freshStartWindow(new Date(2027, 0, 10));

const input = (overrides: Partial<FreshStartViewInput> = {}): FreshStartViewInput => ({
  window: offerWindow,
  state: NO_STATE,
  trackingFocus: 'both',
  intuitiveEating: false,
  locks: { workout: false, nutrition: false },
  lockPending: false,
  habits: habits(),
  comeback: { active: false, stalled: false },
  ...overrides,
});

describe('freshStartView', () => {
  it('offers both tracks when nothing is established', () => {
    expect(freshStartView(input())).toEqual({
      kind: 'offer',
      tracks: ['training', 'food'],
      suppressComeback: true,
    });
  });

  it.each([
    ['no window', { window: null }],
    ['lock pending', { lockPending: true }],
    ['dismissed this season', { state: { ...NO_STATE, seasonYear: 2026, status: 'dismissed' } }],
    ['joinedOnly and never joined', { window: joinedOnlyWindow }],
    ['an active comeback', { comeback: { active: true, stalled: false } }],
    ['no habits', { habits: null }],
    ['every track established', { habits: habits(true, true) }],
  ] as const)('hides with %s', (_name, overrides) => {
    const view = freshStartView(input(overrides as Partial<FreshStartViewInput>));

    expect(view).toEqual({ kind: 'hidden', tracks: [], suppressComeback: false });
  });

  it('shows through a stalled comeback and an inactive one', () => {
    expect(freshStartView(input({ comeback: { active: true, stalled: true } })).kind).toBe('offer');
    expect(freshStartView(input({ comeback: { active: false, stalled: true } })).kind).toBe(
      'offer'
    );
  });

  it('drops established tracks', () => {
    expect(freshStartView(input({ habits: habits(true, false) })).tracks).toEqual(['food']);
  });

  it('follows the tracking focus', () => {
    expect(freshStartView(input({ trackingFocus: 'workout' })).tracks).toEqual(['training']);
    expect(freshStartView(input({ trackingFocus: 'nutrition' })).tracks).toEqual(['food']);
  });

  it('drops food for intuitive eating and locked areas', () => {
    expect(freshStartView(input({ intuitiveEating: true })).tracks).toEqual(['training']);
    expect(freshStartView(input({ locks: { workout: true, nutrition: false } })).tracks).toEqual([
      'food',
    ]);
    expect(freshStartView(input({ locks: { workout: false, nutrition: true } })).tracks).toEqual([
      'training',
    ]);
  });

  it('shows the committed unlocked tracks once joined, even in joinedOnly and without habits', () => {
    const view = freshStartView(input({ window: joinedOnlyWindow, state: joined(), habits: null }));

    expect(view).toEqual({
      kind: 'joined',
      tracks: ['training', 'food'],
      suppressComeback: true,
    });
  });

  it('omits locked committed tracks and hides when all are locked', () => {
    expect(
      freshStartView(input({ state: joined(), locks: { workout: true, nutrition: false } })).tracks
    ).toEqual(['food']);
    expect(
      freshStartView(input({ state: joined(), locks: { workout: true, nutrition: true } })).kind
    ).toBe('hidden');
  });

  it('treats a joined state of another season as no state', () => {
    expect(freshStartView(input({ state: joined({ seasonYear: 2025 }) })).kind).toBe('offer');
    expect(
      freshStartView(input({ state: joined({ seasonYear: 2025 }), window: joinedOnlyWindow })).kind
    ).toBe('hidden');
  });

  it('shows joined through a stalled comeback', () => {
    expect(
      freshStartView(input({ state: joined(), comeback: { active: true, stalled: true } })).kind
    ).toBe('joined');
  });
});
