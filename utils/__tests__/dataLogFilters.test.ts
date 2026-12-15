import {
  countActiveFilters,
  DATE_RANGE_PRESETS,
  describeFilters,
  EMPTY_FILTERS,
  FILTER_SECTIONS,
  isFiltered,
  resolveDateRange,
  setFavoritesOnly,
  setRange,
  toggleListValue,
} from '@/utils/dataLogFilters';

describe('countActiveFilters / isFiltered', () => {
  it('counts nothing for the empty filters of every list', () => {
    for (const filters of Object.values(EMPTY_FILTERS)) {
      expect(countActiveFilters(filters)).toBe(0);
      expect(isFiltered(filters)).toBe(false);
    }
  });

  it('counts one per range, per list value and per switch', () => {
    const nutrition = setRange(
      toggleListValue(
        toggleListValue(EMPTY_FILTERS.nutrition_log, 'mealTypes', 'lunch', []),
        'mealTypes',
        'dinner',
        []
      ),
      '30d'
    );
    const food = setFavoritesOnly(EMPTY_FILTERS.food, true);

    expect(countActiveFilters(nutrition)).toBe(3);
    expect(countActiveFilters(food)).toBe(1);
    expect(isFiltered(food)).toBe(true);
  });
});

describe('toggleListValue', () => {
  const order = ['breakfast', 'lunch', 'dinner'];

  it('adds, removes and keeps the options order', () => {
    const withDinner = toggleListValue(EMPTY_FILTERS.nutrition_log, 'mealTypes', 'dinner', order);
    const withBoth = toggleListValue(withDinner, 'mealTypes', 'breakfast', order);

    expect(withBoth.mealTypes).toEqual(['breakfast', 'dinner']);
    expect(toggleListValue(withBoth, 'mealTypes', 'dinner', order).mealTypes).toEqual([
      'breakfast',
    ]);
  });

  it('does not touch the state it was given', () => {
    const next = toggleListValue(EMPTY_FILTERS.nutrition_log, 'mealTypes', 'lunch', order);

    expect(next).not.toBe(EMPTY_FILTERS.nutrition_log);
    expect(EMPTY_FILTERS.nutrition_log.mealTypes).toEqual([]);
  });
});

describe('describeFilters', () => {
  it('has no chips without filters', () => {
    expect(describeFilters(EMPTY_FILTERS.exercise)).toEqual([]);
  });

  it('makes one chip per value, in section order, each removing only itself', () => {
    const state = setRange(
      toggleListValue(
        toggleListValue(EMPTY_FILTERS.workoutLog, 'types', 'cardio', ['strength', 'cardio']),
        'types',
        'strength',
        ['strength', 'cardio']
      ),
      '7d'
    );

    const chips = describeFilters(state);

    expect(chips.map((chip) => chip.labelKey)).toEqual([
      'common.dataLogFilters.range.7d',
      'workout.type.strength',
      'workout.type.cardio',
    ]);
    expect(countActiveFilters(chips[0].without)).toBe(2);
    expect(chips[1].without).toMatchObject({ range: '7d', types: ['cardio'] });
  });

  it('describes the favourites switch', () => {
    const [chip] = describeFilters(setFavoritesOnly(EMPTY_FILTERS.food, true));

    expect(chip.labelKey).toBe('common.dataLogFilters.favoritesOnly');
    expect(isFiltered(chip.without)).toBe(false);
  });
});

describe('FILTER_SECTIONS', () => {
  it('only offers fields the list actually has', () => {
    for (const [variant, sections] of Object.entries(FILTER_SECTIONS)) {
      const state = EMPTY_FILTERS[variant as keyof typeof EMPTY_FILTERS] as unknown as Record<
        string,
        unknown
      >;
      for (const section of sections) {
        expect(Object.keys(state)).toContain(section.field);
      }
    }
  });
});

describe('resolveDateRange', () => {
  const now = new Date(2026, 11, 15, 14, 30);

  it('has no range for all time', () => {
    expect(resolveDateRange('all', now)).toBeUndefined();
  });

  it('covers N calendar days ending today', () => {
    for (const [preset, days] of [
      ['7d', 7],
      ['30d', 30],
      ['90d', 90],
    ] as const) {
      const range = resolveDateRange(preset, now)!;

      expect(range.startDate).toBe(new Date(2026, 11, 15 - (days - 1)).getTime());
      expect(range.endDate).toBe(new Date(2026, 11, 16).getTime() - 1);
      expect((range.endDayKey - range.startDayKey) / 86_400_000).toBe(days - 1);
      expect(range.endDayKey).toBe(Date.UTC(2026, 11, 15));
    }
  });

  it('has a preset for every range the sections offer', () => {
    expect(DATE_RANGE_PRESETS).toEqual(['all', '7d', '30d', '90d']);
  });
});
