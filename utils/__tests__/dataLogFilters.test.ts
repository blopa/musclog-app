import {
  MUSCLE_GROUP_FILTER,
  MUSCLE_GROUP_FILTER_IDS,
  muscleGroupsOfFilters,
} from '@/database/models/muscleGroupFamily';
import {
  clearSelection,
  countActiveFilters,
  DATE_RANGE_PRESETS,
  describeFilters,
  EMPTY_FILTERS,
  exerciseListFilters,
  FILTER_SECTIONS,
  type FilterSection,
  getRange,
  foodListFilters,
  isFiltered,
  nutritionLogListFilters,
  pickOption,
  resolveDateRange,
  selectedDateRange,
  selectedIds,
  workoutHistoryListFilters,
} from '@/utils/dataLogFilters';

function sectionOf(variant: keyof typeof FILTER_SECTIONS, field: string): FilterSection {
  const section = FILTER_SECTIONS[variant].find((candidate) => candidate.field === field);
  if (!section) {
    throw new Error(`no ${field} section in ${variant}`);
  }

  return section;
}

describe('countActiveFilters / isFiltered', () => {
  it('counts nothing for the empty filters of every list', () => {
    for (const filters of Object.values(EMPTY_FILTERS)) {
      expect(countActiveFilters(filters)).toBe(0);
      expect(isFiltered(filters)).toBe(false);
    }
  });

  it('counts one per chosen value, whichever kind of section holds it', () => {
    const nutrition = pickOption(
      pickOption(
        pickOption(EMPTY_FILTERS.nutrition_log, sectionOf('nutrition_log', 'mealTypes'), 'lunch'),
        sectionOf('nutrition_log', 'mealTypes'),
        'dinner'
      ),
      sectionOf('nutrition_log', 'range'),
      '30d'
    );
    const food = pickOption(EMPTY_FILTERS.food, sectionOf('food', 'favorites'), 'only');

    expect(countActiveFilters(nutrition)).toBe(3);
    expect(countActiveFilters(food)).toBe(1);
    expect(isFiltered(food)).toBe(true);
  });
});

describe('pickOption', () => {
  const mealTypes = sectionOf('nutrition_log', 'mealTypes');

  it('adds, removes and keeps the options order', () => {
    const withDinner = pickOption(EMPTY_FILTERS.nutrition_log, mealTypes, 'dinner');
    const withBoth = pickOption(withDinner, mealTypes, 'breakfast');

    expect(selectedIds(withBoth, 'mealTypes')).toEqual(['breakfast', 'dinner']);
    expect(selectedIds(pickOption(withBoth, mealTypes, 'dinner'), 'mealTypes')).toEqual([
      'breakfast',
    ]);
  });

  it('does not touch the state it was given', () => {
    const next = pickOption(EMPTY_FILTERS.nutrition_log, mealTypes, 'lunch');

    expect(next).not.toBe(EMPTY_FILTERS.nutrition_log);
    expect(selectedIds(EMPTY_FILTERS.nutrition_log, 'mealTypes')).toEqual([]);
  });

  it('keeps one choice in a single-choice section and clears it back to all', () => {
    const range = sectionOf('workoutLog', 'range');
    const week = pickOption(EMPTY_FILTERS.workoutLog, range, '7d');
    const month = pickOption(week, range, '30d');

    expect(getRange(month)).toBe('30d');
    expect(selectedIds(month, 'range')).toEqual(['30d']);
    expect(getRange(clearSelection(month, 'range'))).toBe('all');
  });

  it('reads a range that is not a preset as all time', () => {
    expect(getRange({ variant: 'workoutLog', selected: { range: ['last-century'] } })).toBe('all');
  });
});

describe('describeFilters', () => {
  it('has no chips without filters', () => {
    expect(describeFilters(EMPTY_FILTERS.exercise)).toEqual([]);
  });

  it('makes one chip per value, in section order, each removing only itself', () => {
    const types = sectionOf('workoutLog', 'types');
    const state = pickOption(
      pickOption(pickOption(EMPTY_FILTERS.workoutLog, types, 'cardio'), types, 'strength'),
      sectionOf('workoutLog', 'range'),
      '7d'
    );

    const chips = describeFilters(state);

    expect(chips.map((chip) => chip.labelKey)).toEqual([
      'common.dataLogFilters.range.7d',
      'workout.type.strength',
      'workout.type.cardio',
    ]);
    expect(countActiveFilters(chips[0].without)).toBe(2);
    expect(selectedIds(chips[1].without, 'types')).toEqual(['cardio']);
    expect(getRange(chips[1].without)).toBe('7d');
  });

  it('describes the favourites switch', () => {
    const [chip] = describeFilters(
      pickOption(EMPTY_FILTERS.food, sectionOf('food', 'favorites'), 'only')
    );

    expect(chip.labelKey).toBe('common.dataLogFilters.favoritesOnly');
    expect(isFiltered(chip.without)).toBe(false);
  });
});

describe('FILTER_SECTIONS', () => {
  it('draws every option with its own label key and no duplicate ids', () => {
    for (const sections of Object.values(FILTER_SECTIONS)) {
      for (const section of sections) {
        const ids = section.options.map((option) => option.id);

        expect(new Set(ids).size).toBe(ids.length);
        expect(section.options.every((option) => option.labelKey.length > 0)).toBe(true);
      }
    }
  });

  it('lists one section per field in a list', () => {
    for (const sections of Object.values(FILTER_SECTIONS)) {
      const fields = sections.map((section) => section.field);

      expect(new Set(fields).size).toBe(fields.length);
    }
  });
});

describe('muscle group filters', () => {
  it('offers exactly the chips the stored names fold into', () => {
    const offered = sectionOf('exercise', 'muscleGroups').options.map((option) => option.id);

    expect(offered).toEqual([...MUSCLE_GROUP_FILTER_IDS]);
    expect(new Set(Object.values(MUSCLE_GROUP_FILTER))).toEqual(new Set(offered));
  });

  it('expands a chip into every stored name of both vocabularies', () => {
    expect(muscleGroupsOfFilters(['core']).sort()).toEqual(['abdomen', 'abs', 'core']);
    expect(muscleGroupsOfFilters(['arms']).sort()).toEqual([
      'arms',
      'biceps',
      'forearms',
      'triceps',
    ]);
    expect(muscleGroupsOfFilters(['legs']).sort()).toEqual([
      'calves',
      'hamstrings',
      'legs',
      'quads',
    ]);
    expect(muscleGroupsOfFilters(['chest', 'glutes']).sort()).toEqual(['chest', 'glutes']);
    expect(muscleGroupsOfFilters([])).toEqual([]);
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

describe('the filters a list reads', () => {
  const withSelected = (
    base: (typeof EMPTY_FILTERS)[keyof typeof EMPTY_FILTERS],
    selected: Record<string, readonly string[]>
  ) => ({ ...base, selected });

  it('asks for nothing when nothing is chosen', () => {
    expect(selectedDateRange(EMPTY_FILTERS.userMetric)).toBeUndefined();
    expect(nutritionLogListFilters(EMPTY_FILTERS.nutrition_log)).toEqual({
      mealTypes: [],
      dayRange: undefined,
    });
    expect(foodListFilters(EMPTY_FILTERS.food)).toEqual({ sources: [], favoritesOnly: false });
    expect(exerciseListFilters(EMPTY_FILTERS.exercise)).toEqual({
      muscleGroups: [],
      equipmentTypes: [],
      sources: [],
    });
    expect(workoutHistoryListFilters(EMPTY_FILTERS.workoutLog)).toEqual({ types: [] });
  });

  it('keeps only the ids the list offers', () => {
    const food = withSelected(EMPTY_FILTERS.food, {
      sources: ['usda', 'toString', 'nonsense'],
      favorites: ['only'],
    });
    const exercise = withSelected(EMPTY_FILTERS.exercise, {
      muscleGroups: ['legs', 'nonsense'],
      equipmentTypes: ['cable', 'nonsense'],
      sources: ['user'],
    });
    const workout = withSelected(EMPTY_FILTERS.workoutLog, { types: ['cardio', 'nonsense'] });
    const nutrition = withSelected(EMPTY_FILTERS.nutrition_log, {
      mealTypes: ['lunch', 'nonsense'],
      range: ['7d'],
    });

    expect(foodListFilters(food)).toEqual({ sources: ['usda'], favoritesOnly: true });
    expect(exerciseListFilters(exercise)).toEqual({
      muscleGroups: muscleGroupsOfFilters(['legs']),
      equipmentTypes: ['cable'],
      sources: ['user'],
    });
    expect(workoutHistoryListFilters(workout)).toEqual({ types: ['cardio'] });
    expect(nutritionLogListFilters(nutrition)).toEqual({
      mealTypes: ['lunch'],
      dayRange: expect.objectContaining({
        startDayKey: expect.any(Number),
        endDayKey: expect.any(Number),
      }),
    });
  });
});
