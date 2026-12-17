import type { TFunction } from 'i18next';

import {
  buildFoodSearchRows,
  type FoodSearchRowsInput,
  type SourcePaging,
} from '@/components/modals/foodSearchRows';

type Food = { id: string; name?: string | null };
type MealCard = { meal: { id: string } };

const t = ((key: string) => key) as unknown as TFunction;
const foods = (prefix: string, count: number): Food[] =>
  Array.from({ length: count }, (_, i) => ({ id: `${prefix}${i}`, name: `${prefix} ${i}` }));
const done: SourcePaging = { hasMore: false, isLoadingMore: false };
const more: SourcePaging = { hasMore: true, isLoadingMore: false };

function input(
  overrides: Partial<FoodSearchRowsInput<Food, MealCard>> & {
    search?: Partial<FoodSearchRowsInput<Food, MealCard>['search']>;
  } = {}
): FoodSearchRowsInput<Food, MealCard> {
  const { search, ...rest } = overrides;
  const results = {
    local: foods('l', 2),
    api: foods('o', 3),
    usda: foods('u', 2),
    cnf: [],
    ...search?.results,
  };

  return {
    t,
    searchQuery: 'apple',
    activeFilter: 'all',
    favorites: { foods: [], isLoading: false, hasError: false, paging: done },
    meals: { all: [], filtered: [], isLoading: false, paging: done },
    recent: [],
    showYesterday: false,
    canCreate: true,
    suggested: { title: 'Suggested', foods: null, isLoading: false },
    ...rest,
    search: {
      isInitialLoad: false,
      isLoadingLocal: false,
      isLoadingAPI: false,
      hasLocalResults: results.local.length > 0,
      hasApiResults: results.api.length + results.usda.length > 0,
      localCount: results.local.length,
      apiCount: results.api.length,
      apiError: false,
      usdaError: false,
      showCancel: false,
      firstResolvedApi: 'openfood',
      results,
      filteredCount: results.local.length + results.api.length + results.usda.length,
      paging: { local: done, openfood: done, usda: done, cnf: done },
      cnfFirst: false,
      cnfNotice: null,
      ...search,
      results,
    },
  };
}

const kinds = (rows: { kind: string }[]) => rows.map((row) => row.kind);

describe('buildFoodSearchRows: search results', () => {
  it('stacks your foods, Open Food Facts and USDA under one header, each behind a divider', () => {
    const { rows, endReached } = buildFoodSearchRows(input());
    expect(rows.filter((row) => row.kind === 'sourceDivider').map((row) => row.key)).toEqual([
      'divider-local',
      'divider-openfood',
      'divider-usda',
    ]);
    expect(rows[0]).toMatchObject({ kind: 'header', title: 'foodSearch.bestMatches' });
    expect(rows.filter((row) => row.kind === 'food')).toHaveLength(7);
    expect(endReached).toBeNull();
  });

  it('puts USDA first when it answered first', () => {
    const { rows } = buildFoodSearchRows(input({ search: { firstResolvedApi: 'usda' } }));
    expect(rows.filter((row) => row.kind === 'sourceDivider').map((row) => row.key)).toEqual([
      'divider-local',
      'divider-usda',
      'divider-openfood',
    ]);
  });

  it('pages the LAST section on scroll and gives earlier sections an inline "show more" row', () => {
    const { rows, endReached } = buildFoodSearchRows(
      input({ search: { paging: { local: more, openfood: more, usda: more } } })
    );
    expect(endReached).toBe('usda');
    expect(rows.filter((row) => row.kind === 'showMore').map((row) => row.key)).toEqual([
      'show-more-local',
      'show-more-openfood',
    ]);
    const showLocal = rows.findIndex((row) => row.key === 'show-more-local');
    expect(rows[showLocal + 1]).toMatchObject({ key: 'divider-openfood' });
  });

  it('does not page on scroll while more results may still arrive below', () => {
    const { rows, endReached } = buildFoodSearchRows(
      input({ search: { isLoadingAPI: true, paging: { local: done, openfood: done, usda: more } } })
    );
    expect(endReached).toBeNull();
    expect(rows.at(-2)).toMatchObject({ key: 'show-more-usda' });
    expect(rows.at(-1)).toMatchObject({ kind: 'loading', label: 'foodSearch.searchingAPI' });
  });

  it('shows a spinner row at the tail while its next page loads', () => {
    const { rows } = buildFoodSearchRows(
      input({
        search: {
          paging: { local: done, openfood: done, usda: { hasMore: true, isLoadingMore: true } },
        },
      })
    );
    expect(rows.at(-1)).toMatchObject({ kind: 'loadingMore' });
  });

  it('shows only the picked source on a source tab', () => {
    const { rows } = buildFoodSearchRows(input({ activeFilter: 'openfood' }));
    expect(rows.filter((row) => row.kind === 'sourceDivider').map((row) => row.key)).toEqual([
      'divider-openfood',
    ]);
  });

  it('renders only search.results.favorites on the Favorites tab while All keeps all local results', () => {
    const allLocal = [
      { id: 'fav-1', name: 'Growth Fav' },
      { id: 'non-fav', name: 'Growth Regular' },
    ];
    const favOnly = [{ id: 'fav-1', name: 'Growth Fav' }];

    const favTab = buildFoodSearchRows(
      input({
        activeFilter: 'myFoods',
        search: {
          results: { local: allLocal, favorites: favOnly, api: [], usda: [], cnf: [] },
          filteredCount: favOnly.length,
        },
      })
    );
    expect(favTab.rows.filter((row) => row.kind === 'sourceDivider')).toEqual([
      {
        kind: 'sourceDivider',
        key: 'divider-local',
        source: 'local',
        label: 'foodSearch.yourFavoriteFoods',
      },
    ]);
    expect(favTab.rows.filter((row) => row.kind === 'food')).toMatchObject([
      { kind: 'food', food: { id: 'fav-1' } },
    ]);

    const allTab = buildFoodSearchRows(
      input({
        activeFilter: 'all',
        search: {
          results: { local: allLocal, favorites: favOnly, api: [], usda: [], cnf: [] },
          filteredCount: allLocal.length,
        },
      })
    );
    expect(allTab.rows.filter((row) => row.kind === 'sourceDivider')).toEqual([
      {
        kind: 'sourceDivider',
        key: 'divider-local',
        source: 'local',
        label: 'foodSearch.yourFoods',
      },
    ]);
    expect(allTab.rows.filter((row) => row.kind === 'food')).toMatchObject([
      { kind: 'food', food: { id: 'fav-1' } },
      { kind: 'food', food: { id: 'non-fav' } },
    ]);
  });

  it('shows noResultsFor on the Favorites tab when only non-favorite local foods matched', () => {
    const { rows } = buildFoodSearchRows(
      input({
        activeFilter: 'myFoods',
        search: {
          results: {
            local: [{ id: 'non-fav', name: 'Growth Regular' }],
            favorites: [],
            api: [],
            usda: [],
            cnf: [],
          },
          localCount: 1,
          filteredCount: 0,
        },
      })
    );
    expect(rows.some((row) => row.kind === 'sourceDivider')).toBe(false);
    expect(rows.some((row) => row.kind === 'food')).toBe(false);
    expect(rows.find((row) => row.kind === 'message')).toMatchObject({
      key: 'no-results',
      text: 'foodSearch.noResultsFor',
    });
  });

  it('keeps the pages a source already loaded and puts its error after them', () => {
    const { rows } = buildFoodSearchRows(
      input({
        search: { usdaError: true, results: { local: [], api: [], usda: foods('u', 2) } },
      })
    );
    expect(kinds(rows)).toEqual(['header', 'sourceDivider', 'food', 'food', 'sourceError']);
  });

  it('shows the error row alone when a source failed before any results', () => {
    const { rows } = buildFoodSearchRows(
      input({
        search: {
          apiError: true,
          results: { local: [], api: [], usda: foods('u', 1) },
        },
      })
    );
    expect(kinds(rows)).toEqual([
      'header',
      'sourceDivider',
      'sourceError',
      'sourceDivider',
      'food',
    ]);
  });

  it('shows one large spinner during the first load', () => {
    const { rows } = buildFoodSearchRows(
      input({ search: { isInitialLoad: true, isLoadingLocal: true, isLoadingAPI: true } })
    );
    expect(kinds(rows)).toEqual(['header', 'loading']);
    expect(rows[1]).toMatchObject({ size: 'large', label: 'foodSearch.searchingLocalAndAPI' });
  });

  it('says nothing matched once every source is done', () => {
    const { rows } = buildFoodSearchRows(
      input({ search: { results: { local: [], api: [], usda: [] }, filteredCount: 0 } })
    );
    expect(rows.at(-2)).toMatchObject({
      kind: 'message',
      text: 'foodSearch.noResultsFor',
      hint: 'foodSearch.trySomethingElse',
    });
  });

  it('gives every row a unique key, even when sources share an id', () => {
    const same = [{ id: 'x', name: 'x' }];
    const { rows } = buildFoodSearchRows(
      input({ search: { results: { local: same, api: same, usda: same }, filteredCount: 3 } })
    );
    const keys = rows.map((row) => row.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('filters meals on the meals tab instead of searching foods', () => {
    const meal = { meal: { id: 'm1' } };
    const { rows, endReached } = buildFoodSearchRows(
      input({
        activeFilter: 'meals',
        meals: { all: [meal], filtered: [meal], isLoading: false, paging: more },
      })
    );
    expect(kinds(rows)).toEqual(['header', 'meal']);
    expect(endReached).toBeNull();
  });
});

describe('buildFoodSearchRows: browsing without a query', () => {
  const browse = (overrides: Partial<FoodSearchRowsInput<Food, MealCard>>) =>
    buildFoodSearchRows(input({ searchQuery: '', ...overrides }));

  it('pages favorites on scroll', () => {
    const { rows, endReached } = browse({
      activeFilter: 'myFoods',
      favorites: { foods: foods('f', 10), isLoading: false, hasError: false, paging: more },
    });
    expect(endReached).toBe('favorites');
    expect(rows.some((row) => row.kind === 'showMore')).toBe(false);
  });

  it('pages saved meals on scroll', () => {
    const { endReached } = browse({
      activeFilter: 'meals',
      meals: { all: [{ meal: { id: 'm' } }], filtered: [], isLoading: false, paging: more },
    });
    expect(endReached).toBe('meals');
  });

  it('lists recent foods, the same-as-yesterday card and suggestions on All', () => {
    const { rows, endReached } = browse({
      recent: foods('r', 2),
      showYesterday: true,
      suggested: { title: 'Suggested', foods: foods('r', 1), isLoading: false },
    });
    expect(kinds(rows)).toEqual(['header', 'food', 'food', 'yesterday', 'header', 'food']);
    expect(rows[0]).toMatchObject({ action: 'viewAllRecent' });
    expect(endReached).toBeNull();
  });

  it('explains an empty favorites list or a failed load', () => {
    expect(browse({ activeFilter: 'myFoods' }).rows.at(-1)).toMatchObject({
      text: 'foodSearch.noFavoriteFoods',
    });
    expect(
      browse({
        activeFilter: 'myFoods',
        favorites: { foods: [], isLoading: false, hasError: true, paging: done },
      }).rows.at(-1)
    ).toMatchObject({ text: 'foodSearch.loadFavoritesError' });
  });
});

describe('buildFoodSearchRows: Canadian Nutrient File', () => {
  const cnfFoods = foods('c', 2);
  const withCnf = (overrides: Partial<FoodSearchRowsInput<Food, MealCard>['search']> = {}) =>
    input({
      search: {
        results: { local: foods('l', 1), api: foods('o', 1), usda: foods('u', 1), cnf: cnfFoods },
        ...overrides,
      },
    });
  const dividers = (rows: { kind: string; key?: string }[]) =>
    rows.filter((row) => row.kind === 'sourceDivider').map((row) => row.key);

  it('places the CNF section after Open Food Facts and USDA by default', () => {
    const { rows } = buildFoodSearchRows(withCnf());
    expect(dividers(rows)).toEqual([
      'divider-local',
      'divider-openfood',
      'divider-usda',
      'divider-cnf',
    ]);
  });

  it('places the CNF section first when the locale prefers it', () => {
    const { rows } = buildFoodSearchRows(withCnf({ cnfFirst: true }));
    expect(dividers(rows)).toEqual([
      'divider-local',
      'divider-cnf',
      'divider-openfood',
      'divider-usda',
    ]);
  });

  it('hides the CNF section under other source tabs and shows it under the CNF tab', () => {
    expect(dividers(buildFoodSearchRows(withCnf()).rows)).toContain('divider-cnf');
    expect(dividers(buildFoodSearchRows({ ...withCnf(), activeFilter: 'openfood' }).rows)).toEqual([
      'divider-openfood',
    ]);
    const cnfTab = buildFoodSearchRows({ ...withCnf(), activeFilter: 'cnf' });
    expect(dividers(cnfTab.rows)).toEqual(['divider-cnf']);
    expect(
      cnfTab.rows.filter((row) => row.kind === 'food' && row.decoration === 'cnf')
    ).toHaveLength(2);
  });

  it.each(['notInstalled', 'downloading', 'failed'] as const)(
    'shows a %s notice only with a query under the All tab',
    (status) => {
      const { rows } = buildFoodSearchRows(withCnf({ cnfNotice: status }));
      expect(rows.filter((row) => row.kind === 'cnfNotice')).toEqual([
        { kind: 'cnfNotice', key: 'cnf-notice', status },
      ]);
      expect(
        buildFoodSearchRows({ ...withCnf({ cnfNotice: status }), searchQuery: '' }).rows.some(
          (row) => row.kind === 'cnfNotice'
        )
      ).toBe(false);
      expect(
        buildFoodSearchRows({ ...withCnf({ cnfNotice: status }), activeFilter: 'cnf' }).rows.some(
          (row) => row.kind === 'cnfNotice'
        )
      ).toBe(false);
    }
  );

  it('omits the notice when there is no notice status', () => {
    const { rows } = buildFoodSearchRows(withCnf({ cnfNotice: null }));
    expect(rows.some((row) => row.kind === 'cnfNotice')).toBe(false);
  });

  it('pages the CNF section as its own source when it is last', () => {
    const { endReached, rows } = buildFoodSearchRows(
      withCnf({ paging: { local: done, openfood: done, usda: done, cnf: more } })
    );
    expect(endReached).toBe('cnf');
    expect(rows.some((row) => row.key === 'show-more-cnf')).toBe(false);
  });

  it('shows an inline "show more" for CNF when another section follows it', () => {
    const { rows, endReached } = buildFoodSearchRows(
      withCnf({ cnfFirst: true, paging: { local: done, openfood: done, usda: more, cnf: more } })
    );
    expect(endReached).toBe('usda');
    expect(rows).toContainEqual({
      kind: 'showMore',
      key: 'show-more-cnf',
      source: 'cnf',
      label: 'foodSearch.loadMoreCnf',
      loading: false,
    });
  });
});

describe('buildFoodSearchRows: create from an empty search', () => {
  const nothing = {
    results: { local: [], api: [], usda: [], cnf: [] },
    filteredCount: 0,
  };
  const createRows = (overrides: Parameters<typeof input>[0]) =>
    buildFoodSearchRows(input(overrides)).rows.filter((row) => row.kind === 'create');

  it('offers to create what was typed, trimmed, under the no-results message', () => {
    const { rows } = buildFoodSearchRows(
      input({ searchQuery: '  zorb bar ', search: { ...nothing } })
    );

    expect(kinds(rows)).toEqual(['header', 'message', 'create']);
    expect(rows[2]).toMatchObject({ name: 'zorb bar' });
  });

  it('still offers it when a source failed and nothing else matched', () => {
    expect(createRows({ search: { ...nothing, apiError: true } })).toHaveLength(1);
  });

  it('stays away while searching, with results, without a create handler or on the meals tab', () => {
    expect(createRows({ search: { ...nothing, isLoadingAPI: true } })).toHaveLength(0);
    expect(createRows({ search: { ...nothing, isInitialLoad: true } })).toHaveLength(0);
    expect(createRows({})).toHaveLength(0);
    expect(createRows({ canCreate: false, search: { ...nothing } })).toHaveLength(0);
    expect(createRows({ activeFilter: 'meals', search: { ...nothing } })).toHaveLength(0);
    expect(createRows({ searchQuery: '   ', search: { ...nothing } })).toHaveLength(0);
  });
});
