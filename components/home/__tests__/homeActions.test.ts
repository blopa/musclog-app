import {
  HOME_ACTIONS,
  homeActionListLabel,
  orderHomeActionRows,
  reconcileHomeActions,
} from '../homeActions';

import type { HomeActionContext } from '../homeActions';

import {
  DEFAULT_HOME_ACTIONS,
  HOME_ACTION_KEYS,
  type HomeActionKey,
  MIN_HOME_ACTIONS,
} from '@/constants/homeActions';

describe('HOME_ACTIONS', () => {
  it('configures every key in the canonical list', () => {
    for (const key of HOME_ACTION_KEYS) {
      expect(HOME_ACTIONS[key]).toBeDefined();
      expect(HOME_ACTIONS[key].labelKey).toMatch(/^home\.actions\./);
      expect(HOME_ACTIONS[key].icon).toBeDefined();
      expect(typeof HOME_ACTIONS[key].isAvailable).toBe('function');
    }

    expect(Object.keys(HOME_ACTIONS).sort()).toEqual([...HOME_ACTION_KEYS].sort());
  });

  it('gives every action its own icon', () => {
    const icons = HOME_ACTION_KEYS.map((key) => HOME_ACTIONS[key].icon);

    expect(new Set(icons).size).toBe(HOME_ACTION_KEYS.length);
  });
});

describe('log_cardio', () => {
  it('is offered on every device, because logging a walk needs nothing from the device', () => {
    for (const context of [
      { isAiConfigured: true, isAiMealPhotoEnabled: true, isWeb: false, hasCamera: true },
      { isAiConfigured: false, isAiMealPhotoEnabled: false, isWeb: false, hasCamera: true },
      { isAiConfigured: false, isAiMealPhotoEnabled: false, isWeb: true, hasCamera: true },
    ]) {
      expect(HOME_ACTIONS.log_cardio.isAvailable(context)).toBe(true);
    }
  });
});

describe('homeActionListLabel', () => {
  it('collapses the tile label break into a space', () => {
    expect(homeActionListLabel('Track\nFood')).toBe('Track Food');
    expect(homeActionListLabel('Записать\nеду')).toBe('Записать еду');
    expect(homeActionListLabel('My Meals')).toBe('My Meals');
  });
});

describe('orderHomeActionRows', () => {
  const available: HomeActionKey[] = ['start_workout', 'track_food', 'my_meals', 'add_note'];

  it('lists chosen actions first, in pick order', () => {
    expect(orderHomeActionRows(['add_note', 'start_workout'], available)).toEqual([
      'add_note',
      'start_workout',
      'track_food',
      'my_meals',
    ]);
  });

  it('drops a chosen action this device cannot offer', () => {
    expect(orderHomeActionRows(['ai_photo', 'track_food'], available)).toEqual([
      'track_food',
      'start_workout',
      'my_meals',
      'add_note',
    ]);
  });

  it('never repeats or invents a row', () => {
    const rows = orderHomeActionRows(['my_meals', 'start_workout'], available);

    expect(new Set(rows).size).toBe(rows.length);
    expect([...rows].sort()).toEqual([...available].sort());
  });
});

describe('HOME_ACTIONS[key].isAvailable', () => {
  const native = {
    isAiConfigured: true,
    isAiMealPhotoEnabled: true,
    isWeb: false,
    hasCamera: true,
  };
  const isAvailable = (key: HomeActionKey, context: HomeActionContext) =>
    HOME_ACTIONS[key].isAvailable(context);

  it('hides the AI photo action when no provider is configured', () => {
    expect(isAvailable('ai_photo', native)).toBe(true);
    expect(isAvailable('ai_photo', { ...native, isAiConfigured: false })).toBe(false);
  });

  it('hides the AI photo action when the provider cannot read photos (Apple Intelligence)', () => {
    expect(isAvailable('ai_photo', { ...native, isAiMealPhotoEnabled: false })).toBe(false);
  });

  it('hides the AI photo action when the provider cannot read photos (Apple Intelligence)', () => {
    expect(isAvailable('ai_photo', { ...native, isAiMealPhotoEnabled: false })).toBe(false);
  });

  it('hides the camera-backed actions on web regardless of AI config', () => {
    expect(isAvailable('ai_photo', { ...native, isWeb: true })).toBe(false);
    expect(isAvailable('scan_barcode', { ...native, isWeb: true })).toBe(false);
    expect(isAvailable('scan_barcode', native)).toBe(true);
  });

  it('hides the camera-backed actions on a device without a camera', () => {
    expect(isAvailable('ai_photo', { ...native, hasCamera: false })).toBe(false);
    expect(isAvailable('scan_barcode', { ...native, hasCamera: false })).toBe(false);
    expect(isAvailable('track_food', { ...native, hasCamera: false })).toBe(true);
  });

  it('allows every ungated action on a configured native device', () => {
    const gated: HomeActionKey[] = ['ai_photo', 'scan_barcode'];

    for (const key of HOME_ACTION_KEYS.filter((k) => !gated.includes(k))) {
      expect(isAvailable(key, native)).toBe(true);
    }
  });

  it('has no permanently unavailable action', () => {
    for (const key of HOME_ACTION_KEYS) {
      const reachable = [
        { isAiConfigured: true, isAiMealPhotoEnabled: true, isWeb: false, hasCamera: true },
        { isAiConfigured: false, isAiMealPhotoEnabled: false, isWeb: false, hasCamera: true },
        { isAiConfigured: true, isAiMealPhotoEnabled: true, isWeb: true, hasCamera: true },
      ].some((context) => isAvailable(key, context));

      expect(reachable).toBe(true);
    }
  });
});

describe('reconcileHomeActions', () => {
  const available: HomeActionKey[] = ['start_workout', 'track_food', 'my_meals', 'add_note'];

  it('returns the same array when every chosen action is still offered', () => {
    const selected: HomeActionKey[] = ['track_food', 'add_note'];

    expect(reconcileHomeActions(selected, available, 'both')).toBe(selected);
  });

  it('drops an action this device no longer offers', () => {
    expect(
      reconcileHomeActions(['track_food', 'scan_barcode', 'add_note'], available, 'both')
    ).toEqual(['track_food', 'add_note']);
  });

  it('tops a short selection back up to the floor', () => {
    const reconciled = reconcileHomeActions(['add_note', 'scan_barcode'], available, 'both');

    expect(reconciled).toHaveLength(MIN_HOME_ACTIONS);
    expect(reconciled[0]).toBe('add_note');
    expect(available).toContain(reconciled[1]);
  });

  it('prefers the defaults when topping up, so the row looks like a fresh install', () => {
    expect(reconcileHomeActions(['scan_barcode', 'ai_photo'], available, 'both')).toEqual([
      ...DEFAULT_HOME_ACTIONS,
    ]);
  });

  it('tops up from whatever is offered when the defaults are not', () => {
    const narrow: HomeActionKey[] = ['my_meals', 'add_note'];

    expect(reconcileHomeActions(['scan_barcode'], narrow, 'both')).toEqual(narrow);
  });

  it('never repeats an action or exceeds the floor while topping up', () => {
    const reconciled = reconcileHomeActions(['start_workout'], available, 'both');

    expect(new Set(reconciled).size).toBe(reconciled.length);
    expect(reconciled).toHaveLength(MIN_HOME_ACTIONS);
  });

  it('leaves a full selection alone rather than trimming it', () => {
    const selected: HomeActionKey[] = [...available];

    expect(reconcileHomeActions(selected, available, 'both')).toBe(selected);
  });

  it('tops up a nutrition focus without a camera using my_meals rather than start_workout', () => {
    const noCamera: HomeActionKey[] = [
      'start_workout',
      'track_food',
      'my_meals',
      'add_note',
      'log_cardio',
    ];

    expect(reconcileHomeActions(['track_food', 'scan_barcode'], noCamera, 'nutrition')).toEqual([
      'track_food',
      'my_meals',
    ]);
  });

  it('prefers ai_photo then add_note before workout actions on a nutrition focus', () => {
    const withAiPhoto: HomeActionKey[] = [
      'start_workout',
      'track_food',
      'ai_photo',
      'add_note',
      'log_cardio',
    ];
    expect(reconcileHomeActions(['track_food'], withAiPhoto, 'nutrition')).toEqual([
      'track_food',
      'ai_photo',
    ]);

    const onlyNoteAndWorkouts: HomeActionKey[] = ['start_workout', 'add_note', 'log_cardio'];
    expect(reconcileHomeActions(['scan_barcode'], onlyNoteAndWorkouts, 'nutrition')).toEqual([
      'add_note',
      'start_workout',
    ]);
  });

  it('tops up a workout focus with workout actions and add_note before nutrition actions', () => {
    const noLogCardio: HomeActionKey[] = [
      'start_workout',
      'track_food',
      'scan_barcode',
      'my_meals',
      'add_note',
    ];
    expect(reconcileHomeActions(['start_workout'], noLogCardio, 'workout')).toEqual([
      'start_workout',
      'add_note',
    ]);

    const allUngated: HomeActionKey[] = [
      'start_workout',
      'track_food',
      'my_meals',
      'add_note',
      'log_cardio',
    ];
    expect(reconcileHomeActions(['scan_barcode'], allUngated, 'workout')).toEqual([
      'start_workout',
      'log_cardio',
    ]);
  });

  it('keeps existing top-up behavior for both focus', () => {
    expect(reconcileHomeActions(['scan_barcode', 'ai_photo'], available, 'both')).toEqual([
      ...DEFAULT_HOME_ACTIONS,
    ]);
  });
});
