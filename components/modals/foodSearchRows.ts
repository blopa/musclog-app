import type { TFunction } from 'i18next';

export type PagedSource = 'local' | 'openfood' | 'usda' | 'cnf' | 'favorites' | 'meals';
export type ResultSource = 'local' | 'openfood' | 'usda' | 'cnf';
export type FoodSearchFilter = 'all' | 'myFoods' | 'openfood' | 'usda' | 'cnf' | 'meals';
export type CnfNoticeStatus = 'notInstalled' | 'downloading' | 'failed';

type FoodLike = { id: string; name?: string | null };
type MealLike = { meal: { id: string } };

export type FoodRowDecoration = 'local' | 'api' | 'usda' | 'cnf' | 'plain';

export type FoodSearchRow<TFood extends FoodLike, TMeal extends MealLike> =
  | {
      kind: 'header';
      key: string;
      title: string;
      icon?: 'suggested';
      action?: 'viewAllRecent';
    }
  | { kind: 'sourceDivider'; key: string; source: ResultSource; label: string }
  | { kind: 'food'; key: string; food: TFood; decoration: FoodRowDecoration }
  | { kind: 'meal'; key: string; mealData: TMeal }
  | { kind: 'sourceError'; key: string; source: 'openfood' | 'usda' }
  | { kind: 'loading'; key: string; size: 'large' | 'small'; label?: string; cancellable: boolean }
  | { kind: 'message'; key: string; text: string; hint?: string }
  | { kind: 'create'; key: string; name: string }
  | { kind: 'showMore'; key: string; source: ResultSource; label: string; loading: boolean }
  | { kind: 'cnfNotice'; key: string; status: CnfNoticeStatus }
  | { kind: 'loadingMore'; key: string }
  | { kind: 'yesterday'; key: string };

type Paging = { source: PagedSource; hasMore: boolean; isLoadingMore: boolean };

export type SourcePaging = { hasMore: boolean; isLoadingMore: boolean };

export type FoodSearchRowsInput<TFood extends FoodLike, TMeal extends MealLike> = {
  t: TFunction;
  searchQuery: string;
  activeFilter: FoodSearchFilter;
  search: {
    isInitialLoad: boolean;
    isLoadingLocal: boolean;
    isLoadingAPI: boolean;
    hasLocalResults: boolean;
    hasApiResults: boolean;
    localCount: number;
    apiCount: number;
    apiError: boolean;
    usdaError: boolean;
    showCancel: boolean;
    firstResolvedApi: ResultSource | null | undefined;
    results: { local: TFood[]; favorites?: TFood[]; api: TFood[]; usda: TFood[]; cnf: TFood[] };
    filteredCount: number;
    paging: Record<ResultSource, SourcePaging>;
    cnfFirst: boolean;
    cnfNotice: CnfNoticeStatus | null;
  };
  favorites: { foods: TFood[]; isLoading: boolean; hasError: boolean; paging: SourcePaging };
  meals: { all: TMeal[]; filtered: TMeal[]; isLoading: boolean; paging: SourcePaging };
  recent: TFood[];
  showYesterday: boolean;
  canCreate: boolean;
  suggested: { title: string; foods: TFood[] | null; isLoading: boolean };
};

export type FoodSearchRows<TFood extends FoodLike, TMeal extends MealLike> = {
  rows: FoodSearchRow<TFood, TMeal>[];
  endReached: PagedSource | null;
};

type Section<TFood extends FoodLike, TMeal extends MealLike> = {
  rows: FoodSearchRow<TFood, TMeal>[];
  paging?: Paging;
};

const SHOW_MORE_KEYS: Record<ResultSource, string> = {
  local: 'foodSearch.loadMoreLocal',
  openfood: 'foodSearch.loadMoreAPI',
  usda: 'foodSearch.loadMoreUSDA',
  cnf: 'foodSearch.loadMoreCnf',
};

const isResultSource = (source: PagedSource): source is ResultSource => source in SHOW_MORE_KEYS;

export function searchSectionTitle(
  isInitialLoad: boolean,
  hasLocalResults: boolean,
  hasApiResults: boolean,
  isLoadingAPI: boolean,
  t: TFunction
): string {
  if (isInitialLoad) {
    return t('foodSearch.searching');
  }

  if (hasLocalResults || hasApiResults || isLoadingAPI) {
    return t('foodSearch.bestMatches');
  }

  return t('foodSearch.noResults');
}

export function searchingStatusText(
  isLoadingLocal: boolean,
  isLoadingAPI: boolean,
  t: TFunction
): string {
  if (isLoadingLocal && isLoadingAPI) {
    return t('foodSearch.searchingLocalAndAPI');
  }

  if (isLoadingLocal) {
    return t('foodSearch.searchingLocal');
  }

  return t('foodSearch.searchingAPI');
}

function foodRows<TFood extends FoodLike, TMeal extends MealLike>(
  prefix: string,
  foods: TFood[],
  decoration: FoodRowDecoration
): FoodSearchRow<TFood, TMeal>[] {
  return foods.map((food) => ({
    kind: 'food' as const,
    key: `${prefix}-${food.id}`,
    food: decoration === 'local' ? { ...food, name: food.name ?? '' } : food,
    decoration,
  }));
}

function mealRows<TFood extends FoodLike, TMeal extends MealLike>(
  meals: TMeal[]
): FoodSearchRow<TFood, TMeal>[] {
  return meals.map((mealData) => ({
    kind: 'meal' as const,
    key: `meal-${mealData.meal.id}`,
    mealData,
  }));
}

function cnfResultSection<TFood extends FoodLike, TMeal extends MealLike>(
  input: FoodSearchRowsInput<TFood, TMeal>
): Section<TFood, TMeal> | null {
  const { t, activeFilter, search } = input;
  const foods = search.results.cnf;
  if (!(activeFilter === 'all' || activeFilter === 'cnf') || foods.length === 0) {
    return null;
  }

  return {
    rows: [
      {
        kind: 'sourceDivider',
        key: 'divider-cnf',
        source: 'cnf',
        label: t('foodSearch.cnf', { count: foods.length }),
      },
      ...foodRows<TFood, TMeal>('cnf', foods, 'cnf'),
    ],
    paging: { source: 'cnf', ...search.paging.cnf },
  };
}

function searchSections<TFood extends FoodLike, TMeal extends MealLike>(
  input: FoodSearchRowsInput<TFood, TMeal>
): Section<TFood, TMeal>[] {
  const { t, searchQuery, activeFilter, search, meals, canCreate } = input;

  if (activeFilter === 'meals') {
    const header: FoodSearchRow<TFood, TMeal> = {
      kind: 'header',
      key: 'header-meals',
      title: t('foodSearch.filters.meals'),
    };
    if (meals.isLoading) {
      return [
        {
          rows: [
            header,
            { kind: 'loading', key: 'loading-meals', size: 'small', cancellable: false },
          ],
        },
      ];
    }

    return [
      {
        rows: [
          header,
          ...(meals.filtered.length > 0
            ? mealRows<TFood, TMeal>(meals.filtered)
            : [
                {
                  kind: 'message' as const,
                  key: 'no-meal-results',
                  text: t('foodSearch.noResultsFor', { query: searchQuery }),
                  hint: t('foodSearch.trySomethingElse'),
                },
              ]),
        ],
      },
    ];
  }

  const sections: Section<TFood, TMeal>[] = [
    {
      rows: [
        {
          kind: 'header',
          key: 'header-search',
          title: searchSectionTitle(
            search.isInitialLoad,
            search.hasLocalResults,
            search.hasApiResults,
            search.isLoadingAPI,
            t
          ),
        },
      ],
    },
  ];

  if (search.isInitialLoad) {
    sections.push({
      rows: [
        {
          kind: 'loading',
          key: 'loading-search',
          size: 'large',
          label: searchingStatusText(search.isLoadingLocal, search.isLoadingAPI, t),
          cancellable: search.showCancel,
        },
      ],
    });

    return sections;
  }

  const { results, paging } = search;
  if (search.filteredCount > 0 || search.apiError || search.usdaError) {
    if (activeFilter === 'all' && results.local.length > 0) {
      sections.push({
        rows: [
          {
            kind: 'sourceDivider',
            key: 'divider-local',
            source: 'local',
            label: t('foodSearch.yourFoods', { count: results.local.length }),
          },
          ...foodRows<TFood, TMeal>('local', results.local, 'local'),
        ],
        paging: { source: 'local', ...paging.local },
      });
    } else if (activeFilter === 'myFoods') {
      const favoriteSearchFoods = results.favorites ?? results.local;
      if (favoriteSearchFoods.length > 0) {
        sections.push({
          rows: [
            {
              kind: 'sourceDivider',
              key: 'divider-local',
              source: 'local',
              label: t('foodSearch.yourFavoriteFoods'),
            },
            ...foodRows<TFood, TMeal>('local', favoriteSearchFoods, 'local'),
          ],
          paging: { source: 'local', ...paging.local },
        });
      }
    }

    const apiOrder: ('openfood' | 'usda')[] =
      search.firstResolvedApi === 'usda' ? ['usda', 'openfood'] : ['openfood', 'usda'];
    const cnfSection = cnfResultSection<TFood, TMeal>(input);
    if (cnfSection && search.cnfFirst) {
      sections.push(cnfSection);
    }

    for (const source of apiOrder) {
      const foods = source === 'openfood' ? results.api : results.usda;
      const error = source === 'openfood' ? search.apiError : search.usdaError;
      if (!(activeFilter === 'all' || activeFilter === source) || (foods.length === 0 && !error)) {
        continue;
      }

      sections.push({
        rows: [
          {
            kind: 'sourceDivider',
            key: `divider-${source}`,
            source,
            label: t(source === 'openfood' ? 'foodSearch.openFoodFacts' : 'foodSearch.usda', {
              count: foods.length,
            }),
          },
          ...foodRows<TFood, TMeal>(source, foods, source === 'openfood' ? 'api' : 'usda'),
          ...(error ? [{ kind: 'sourceError' as const, key: `error-${source}`, source }] : []),
        ],
        paging: { source, ...paging[source] },
      });
    }

    if (cnfSection && !search.cnfFirst) {
      sections.push(cnfSection);
    }
  }

  if (search.cnfNotice && searchQuery.trim() && activeFilter === 'all') {
    sections.push({
      rows: [{ kind: 'cnfNotice', key: 'cnf-notice', status: search.cnfNotice }],
    });
  }

  if (search.isLoadingAPI) {
    sections.push({
      rows: [
        {
          kind: 'loading',
          key: 'loading-api',
          size: 'small',
          label: t('foodSearch.searchingAPI'),
          cancellable: search.showCancel,
        },
      ],
    });
  } else if (
    !search.apiError &&
    !search.usdaError &&
    search.filteredCount === 0 &&
    searchQuery.trim()
  ) {
    sections.push({
      rows: [
        {
          kind: 'message',
          key: 'no-results',
          text: t('foodSearch.noResultsFor', { query: searchQuery }),
          hint:
            search.localCount === 0 && search.apiCount === 0
              ? t('foodSearch.trySomethingElse')
              : undefined,
        },
      ],
    });
  }

  const name = searchQuery.trim();
  if (canCreate && name && !search.isLoadingAPI && search.filteredCount === 0) {
    sections[sections.length - 1].rows.push({ kind: 'create', key: 'create-food', name });
  }

  return sections;
}

function browseSections<TFood extends FoodLike, TMeal extends MealLike>(
  input: FoodSearchRowsInput<TFood, TMeal>
): Section<TFood, TMeal>[] {
  const { t, activeFilter, favorites, meals, recent, suggested } = input;

  if (activeFilter === 'myFoods') {
    const header: FoodSearchRow<TFood, TMeal> = {
      kind: 'header',
      key: 'header-favorites',
      title: t('foodSearch.yourFavoriteFoods'),
    };
    if (favorites.isLoading) {
      return [
        {
          rows: [
            header,
            { kind: 'loading', key: 'loading-favorites', size: 'small', cancellable: false },
          ],
        },
      ];
    }

    if (favorites.hasError || favorites.foods.length === 0) {
      return [
        {
          rows: [
            header,
            {
              kind: 'message',
              key: 'favorites-message',
              text: t(
                favorites.hasError ? 'foodSearch.loadFavoritesError' : 'foodSearch.noFavoriteFoods'
              ),
            },
          ],
        },
      ];
    }

    return [
      {
        rows: [header, ...foodRows<TFood, TMeal>('favorite', favorites.foods, 'plain')],
        paging: { source: 'favorites', ...favorites.paging },
      },
    ];
  }

  if (activeFilter === 'meals') {
    const header: FoodSearchRow<TFood, TMeal> = {
      kind: 'header',
      key: 'header-meals',
      title: t('foodSearch.filters.meals'),
    };
    if (meals.isLoading) {
      return [
        {
          rows: [
            header,
            {
              kind: 'loading',
              key: 'loading-meals',
              size: 'small',
              label: t('foodSearch.loadingMeals'),
              cancellable: false,
            },
          ],
        },
      ];
    }

    if (meals.all.length === 0) {
      return [
        {
          rows: [header, { kind: 'message', key: 'no-meals', text: t('foodSearch.noMeals') }],
        },
      ];
    }

    return [
      {
        rows: [header, ...mealRows<TFood, TMeal>(meals.all)],
        paging: { source: 'meals', ...meals.paging },
      },
    ];
  }

  const sections: Section<TFood, TMeal>[] = [
    {
      rows: [
        {
          kind: 'header',
          key: 'header-recent',
          title: t('foodSearch.recentHistory'),
          action: 'viewAllRecent',
        },
        ...(recent.length > 0
          ? foodRows<TFood, TMeal>('recent', recent, 'plain')
          : [{ kind: 'message' as const, key: 'no-recent', text: t('foodSearch.noRecentFoods') }]),
        ...(activeFilter === 'all' && input.showYesterday
          ? [{ kind: 'yesterday' as const, key: 'yesterday' }]
          : []),
      ],
    },
  ];

  if (suggested.foods && suggested.foods.length > 0) {
    sections.push({
      rows: [
        { kind: 'header', key: 'header-suggested', title: suggested.title, icon: 'suggested' },
        ...(suggested.isLoading
          ? [
              {
                kind: 'loading' as const,
                key: 'loading-suggested',
                size: 'small' as const,
                cancellable: false,
              },
            ]
          : foodRows<TFood, TMeal>('suggested', suggested.foods, 'plain')),
      ],
    });
  }

  return sections;
}

export function buildFoodSearchRows<TFood extends FoodLike, TMeal extends MealLike>(
  input: FoodSearchRowsInput<TFood, TMeal>
): FoodSearchRows<TFood, TMeal> {
  const sections = input.searchQuery ? searchSections(input) : browseSections(input);
  const last = sections.length - 1;
  const rows: FoodSearchRow<TFood, TMeal>[] = [];
  let endReached: PagedSource | null = null;

  sections.forEach((section, index) => {
    rows.push(...section.rows);
    const { paging } = section;
    if (!paging?.hasMore) {
      return;
    }

    if (index === last || !isResultSource(paging.source)) {
      endReached = paging.source;
      if (paging.isLoadingMore) {
        rows.push({ kind: 'loadingMore', key: `loading-more-${paging.source}` });
      }
    } else {
      rows.push({
        kind: 'showMore',
        key: `show-more-${paging.source}`,
        source: paging.source,
        label: input.t(
          paging.isLoadingMore ? 'foodSearch.loadingMore' : SHOW_MORE_KEYS[paging.source]
        ),
        loading: paging.isLoadingMore,
      });
    }
  });

  return { rows, endReached };
}
