import * as Localization from 'expo-localization';
import type { TFunction } from 'i18next';
import {
  AlertTriangle,
  Apple,
  Beef,
  BookOpen,
  Carrot,
  Coffee,
  Cookie,
  CookingPot,
  Donut,
  Egg,
  Fish,
  Globe,
  Grape,
  Landmark,
  Lightbulb,
  type LucideIcon,
  Milk,
  Pizza,
  Plus,
  QrCode,
  Salad,
  Search,
  Soup,
  Utensils,
  UtensilsCrossed,
  Wheat,
} from 'lucide-react-native';
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Image,
  ImageSourcePropType,
  type ListRenderItemInfo,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { FoodSearchItemCard } from '@/components/cards/FoodSearchItemCard';
import { SameAsYesterdayCard } from '@/components/cards/SameAsYesterdayCard';
import { FilterTabs } from '@/components/FilterTabs';
import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { FieldSurface } from '@/components/skin/FieldSurface';
import { PlatedOptionTile } from '@/components/skin/PlatedOptionRow';
import { PlatedResultRow } from '@/components/skin/PlatedResultRow';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { TextButton } from '@/components/theme/TextButton';
import { isFoodSourceEnabled } from '@/constants/settings';
import { type MealType } from '@/database/models';
import Meal from '@/database/models/Meal';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { withMealTotals } from '@/database/services/mealResolution';
import { NutritionService } from '@/database/services/NutritionService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFavoriteFoods } from '@/hooks/useFavoriteFoods';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useMeals, type UseMealsResultBasic } from '@/hooks/useMeals';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import useNutritionLogs from '@/hooks/useNutritionLogs';
import { useSettings } from '@/hooks/useSettings';
import { useStorageSizeFormatter } from '@/hooks/useStorageSizeFormatter';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { type UnifiedFoodResult, useUnifiedFoodSearch } from '@/hooks/useUnifiedFoodSearch';
import { useYesterdayMealData } from '@/hooks/useYesterdayMealData';
import { cnfCatalogueStore } from '@/services/cnf/cnfCatalogueStore';
import { blurFilter } from '@/utils/blurFilter';
import { localCalendarDayDate, withCurrentTimeOnDay } from '@/utils/calendarDate';
import { CNF_DATASET } from '@/utils/cnf/cnfDataset';
import { prefersCnfFirst } from '@/utils/cnf/cnfRegion';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { resolveRoundedPer100gCaloriesForDisplay } from '@/utils/inferCaloriesFromMacros';
import { mealTypeForHour } from '@/utils/mealTypeForHour';
import { isPlated } from '@/utils/skin';
import { gramsToDisplay } from '@/utils/unitConversion';
import { getMassUnitI18nKey } from '@/utils/units';

import { ConfirmationModal } from './ConfirmationModal';
import { FoodMealTrackingDetailsModal } from './FoodMealTrackingDetailsModal';
import {
  buildFoodSearchRows,
  type FoodSearchFilter,
  type FoodSearchRow,
  type PagedSource,
  type ResultSource,
} from './foodSearchRows';
import { FullScreenModal } from './FullScreenModal';
import { RecentNutritionHistoryModal } from './RecentNutritionHistoryModal';

function productFromSearchFor(food: UnifiedFoodResult): unknown {
  if (food.source === 'cnf') {
    return food._raw;
  }

  return food.source === 'openfood' || food.source === 'usda'
    ? { ...food._raw, source: food.source }
    : undefined;
}

const CNF_NOTICE_KEYS = {
  notInstalled: 'foodSearch.cnfNotice.notInstalled',
  downloading: 'foodSearch.cnfNotice.downloading',
  failed: 'foodSearch.cnfNotice.failed',
} as const;

const FOOD_ICONS: LucideIcon[] = [
  Apple,
  Beef,
  Carrot,
  Coffee,
  Cookie,
  CookingPot,
  Donut,
  Egg,
  Fish,
  Grape,
  Milk,
  Pizza,
  Salad,
  Soup,
  Utensils,
  UtensilsCrossed,
  Wheat,
];

function pickRandomFoodIcon(): LucideIcon {
  return FOOD_ICONS[Math.floor(Math.random() * FOOD_ICONS.length)];
}

type FoodItem = UnifiedFoodResult & {
  iconName?: string;
  iconColor?: string;
  iconBgColor?: string;
  image?: ImageSourcePropType;
  grade?: string;
  gradeColor?: string;
  lastGramWeight?: number;
};

type FoodSearchModalProps = {
  visible: boolean;
  onClose: () => void;
  mealType?: MealType;
  logDate?: Date;
  initialTab?: 'all' | 'myFoods' | 'openfood' | 'usda' | 'meals';
  initialQuery?: string;
  onCreatePress?: (name?: string) => void;
  onBarcodeScanPress?: () => void;
  onFoodSelect?: (food: FoodItem) => void;
  onFoodPicked?: (food: FoodItem) => void;
  children?: ReactNode;
  onFoodTracked?: () => void;
  onFirstNutritionLog?: () => void;
  isAiEnabled?: boolean;
};

type UnderlineTabsProps = {
  tabs: { id: string; label: string }[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
};

function getMealsTabLabel(options: {
  searchQuery: string;
  filteredCount: number;
  totalCount?: number;
  t: TFunction;
}): string {
  const { searchQuery, filteredCount, totalCount, t } = options;
  const base = t('foodSearch.filters.meals');
  if (searchQuery.trim()) {
    return `${base} (${filteredCount})`;
  }

  if (totalCount !== undefined) {
    return `${base} (${totalCount})`;
  }

  return base;
}

function UnderlineTabs({ tabs, activeTab, onTabChange }: UnderlineTabsProps) {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return (
      <FilterTabs
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={onTabChange}
        containerClassName="py-2"
        scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.base }}
        revealActiveTab
      />
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="flex-row"
      contentContainerStyle={{
        paddingHorizontal: theme.spacing.padding.base,
        paddingTop: theme.spacing.padding.sm,
        gap: theme.spacing.gap.xl,
      }}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onTabChange(tab.id)}
            className="pb-3"
            style={{
              borderBottomWidth: theme.borderWidth.medium,
              borderBottomColor: isActive ? theme.colors.accent.primary : 'transparent',
            }}
          >
            <Text
              className="whitespace-nowrap text-sm"
              style={{
                color: isActive ? theme.colors.accent.primary : theme.colors.text.secondary,
                fontWeight: isActive
                  ? theme.typography.fontWeight.semibold
                  : theme.typography.fontWeight.medium,
              }}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

type SectionHeaderProps = {
  title: string;
  icon?: typeof Lightbulb;
  rightAction?: {
    label: string;
    onPress: () => void;
  };
};

function SectionHeader({ title, icon: Icon, rightAction }: SectionHeaderProps) {
  const theme = useTheme();
  return (
    <View className="mb-3 flex-row items-center justify-between px-1">
      <View className="flex-row items-center gap-2">
        {Icon ? <Icon size={theme.iconSize.sm} color={theme.colors.accent.primary} /> : null}
        <Text className="text-xs font-semibold text-text-secondary">{title}</Text>
      </View>
      {rightAction ? (
        <Pressable onPress={rightAction.onPress} className="p-3">
          <Text className="text-xs font-semibold text-accent-primary">{rightAction.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

type MealCardData = {
  meal: Meal;
  name: string;
  description?: string;
  imageUrl?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

type MealSearchCardProps = {
  mealData: MealCardData;
  onAddPress: () => void;
  intuitiveMode?: boolean;
  index: number;
};

function MealSearchCard({
  mealData,
  onAddPress,
  intuitiveMode = false,
  index,
}: MealSearchCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const { failed: imageFailed, onError: handleImageError } = useImageFailed(mealData.imageUrl);

  const macroSummary = t('food.manageFoodLibrary.macrosFormat', {
    protein: intuitiveMode ? '0' : formatRoundedDecimal(mealData.protein, 2),
    carbs: intuitiveMode ? '0' : formatRoundedDecimal(mealData.carbs, 2),
    fat: intuitiveMode ? '0' : formatRoundedDecimal(mealData.fat, 2),
  });

  const photoUrl = mealData.imageUrl && !imageFailed ? mealData.imageUrl : undefined;
  const macros = { protein: mealData.protein, carbs: mealData.carbs, fat: mealData.fat };
  const details = (
    <>
      <Text className="flex-1 truncate pr-2 font-semibold text-text-primary" numberOfLines={1}>
        {mealData.name}
      </Text>
      {mealData.description ? (
        <Text className="truncate text-sm text-text-secondary" numberOfLines={1}>
          {mealData.description}
        </Text>
      ) : null}
      <Text
        className="mt-0.5 text-sm text-text-secondary"
        style={intuitiveMode ? blurFilter(4) : undefined}
      >
        {t('common.joinBullet', {
          first: `${intuitiveMode ? '0' : formatRoundedDecimal(toDisplay(mealData.calories), 2)} ${unitLabel}`,
          second: macroSummary,
        })}
      </Text>
    </>
  );

  if (isPlated(theme.skin)) {
    return (
      <PlatedResultRow
        index={index}
        onAddPress={onAddPress}
        tile={
          <PlatedOptionTile
            index={index}
            imageUrl={photoUrl}
            onImageError={handleImageError}
            art={photoUrl ? undefined : <MealMacroIcon macros={macros} size={theme.size['10']} />}
          />
        }
      >
        {details}
      </PlatedResultRow>
    );
  }

  return (
    <Pressable className="flex-row items-center gap-3 rounded-card border border-border-light bg-bg-tint p-3 active:scale-[0.98]">
      <View
        className="h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-control border"
        style={{
          backgroundColor: theme.colors.background.card,
          borderColor: 'transparent',
        }}
      >
        {photoUrl ? (
          <Image
            source={{ uri: photoUrl }}
            className="h-full w-full"
            resizeMode="cover"
            style={{ borderRadius: theme.borderRadius.xl }}
            onError={handleImageError}
          />
        ) : (
          <MealMacroIcon macros={macros} size={theme.size[12]} />
        )}
      </View>

      <View className="min-w-0 flex-1">{details}</View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.a11y.add')}
        className="h-11 w-11 items-center justify-center rounded-full bg-bg-tint active:bg-accent-primary"
        hitSlop={4}
        onPress={onAddPress}
        style={{
          backgroundColor: theme.colors.background.card,
        }}
      >
        <Plus size={theme.iconSize.lg} color={theme.colors.accent.primary} />
      </Pressable>
    </Pressable>
  );
}

export function FoodSearchModal({
  visible,
  onClose,
  mealType: launchMealType,
  logDate,
  initialTab = 'all',
  initialQuery,
  onCreatePress,
  onBarcodeScanPress,
  onFoodSelect,
  onFoodPicked,
  children,
  onFoodTracked,
  onFirstNutritionLog,
  isAiEnabled = true,
}: FoodSearchModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const { closeAfterNested } = nested;
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { foodSearchSource, intuitiveEatingMode, units } = useSettings();
  const searchMode = { isPick: !!onFoodPicked, showMealsTab: !onFoodPicked };
  const [clockMealType] = useKeyedState<MealType>(
    () => mealTypeForHour(new Date().getHours()),
    [visible]
  );
  const mealType = launchMealType ?? clockMealType;
  const seedDeps = [visible, initialTab, initialQuery, searchMode.isPick];
  const [searchQuery, setSearchQuery] = useKeyedState<string>((previous) => {
    if (visible && initialQuery) {
      return initialQuery;
    }

    return previous?.value ?? '';
  }, seedDeps);
  const [searchSessionIcon] = useKeyedState<LucideIcon>(
    (previous) => (previous === undefined || searchQuery ? pickRandomFoodIcon() : previous.value),
    [searchQuery]
  );
  const [activeFilter, setActiveFilter] = useKeyedState<string>(
    (previous) => (visible ? initialTab : (previous?.value ?? 'all')),
    seedDeps
  );
  const [selectedFood, setSelectedFood] = useSubModalState<FoodItem | null>(visible, null);
  const [selectedMeal, setSelectedMeal] = useSubModalState<Meal | null>(visible, null);
  const [isFoodDetailsVisible, setIsFoodDetailsVisible] = useSubModalVisibility(visible);
  const [isMealDetailsVisible, setIsMealDetailsVisible] = useSubModalVisibility(visible);
  const [portion100gName, setPortion100gName] = useState<string>('100g');
  const [isRecentNutritionHistoryModalVisible, setIsRecentNutritionHistoryModalVisible] =
    useSubModalVisibility(visible);
  const [confirmSameAsYesterdayVisible, setConfirmSameAsYesterdayVisible] =
    useSubModalVisibility(visible);
  const [isAddingSameAsYesterday, setIsAddingSameAsYesterday] = useState(false);

  const { yesterdayMealData, isLoadingYesterday, hasItemsTrackedForSelectedDate } =
    useYesterdayMealData({
      visible,
      mealType,
      logDate,
    });

  useEffect(() => {
    if (!visible) {
      return;
    }

    let mounted = true;
    inBackground(
      FoodPortionService.get100gPortion().then((portion) => {
        if (mounted) {
          setPortion100gName(portion?.name ?? '100g');
        }
      }),
      'FoodSearchModal.FoodPortionService.get100gPortion'
    );
    return () => {
      mounted = false;
    };
  }, [visible]);

  const { recentFoods: recentFoodsRaw } = useNutritionLogs({
    mode: 'recent',
    mealType,
    visible,
    initialLimit: 5,
    enableReactivity: true,
  }) as UseMealsResultBasic & { recentFoods: any[] };

  const recentFoods = useMemo(() => {
    return (recentFoodsRaw || []).map((item) => {
      const food = item.food;

      return {
        id: food.id,
        name: food.name ?? '',
        description: t('food.descriptionFormat', {
          brand: food.brand || t('foodSearch.customFoodLabel'),
          calories: formatEnergyWithUnit(
            resolveRoundedPer100gCaloriesForDisplay({
              calories: food.calories,
              protein: food.protein,
              carbs: food.carbs,
              fat: food.fat,
              fiber: food.fiber,
            })
          ),
          amount: units === 'imperial' ? Math.round(gramsToDisplay(100, units)) : 100,
          unit: t(getMassUnitI18nKey(units)),
        }),
        brand: food.brand,
        serving_size: portion100gName,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        fiber: food.fiber,
        imageUrl: food.imageUrl,
        source: 'local',
        iconName: 'utensils-crossed',
        iconColor: theme.colors.accent.primary,
        iconBgColor: theme.colors.accent.primary10,
        lastGramWeight: item.lastGramWeight,
        _raw: food,
      } as FoodItem;
    });
  }, [
    recentFoodsRaw,
    t,
    formatEnergyWithUnit,
    units,
    theme.colors.accent.primary,
    theme.colors.accent.primary10,
    portion100gName,
  ]);

  const { apiLimit: openFoodLimit, usdaLimit } = useMemo(() => {
    if (
      isFoodSourceEnabled(foodSearchSource, 'openfood') &&
      isFoodSourceEnabled(foodSearchSource, 'usda') &&
      process.env.EXPO_PUBLIC_USDA_API_KEY
    ) {
      return { apiLimit: 10, usdaLimit: 10 };
    }

    return { apiLimit: 20, usdaLimit: 20 };
  }, [foodSearchSource]);

  const {
    resultsBySource,
    isLoadingLocal,
    isLoadingAPI,
    apiError,
    usdaError,
    localCount,
    apiCount,
    hasLocalResults,
    hasApiResults,
    isInitialLoad,
    hasMoreLocal,
    hasMoreAPI,
    hasMoreUSDA,
    hasMoreCnf,
    isLoadingMoreLocal,
    isLoadingMoreAPI,
    isLoadingMoreUSDA,
    loadMoreLocal,
    loadMoreAPI,
    loadMoreUSDA,
    loadMoreCnf,
    cnfStatus,
    firstResolvedApi,
    retryAPI,
    retryUSDA,
    cancelSearch,
    triggerNow,
  } = useUnifiedFoodSearch({
    searchTerm: searchQuery,
    enabled: visible,
    includeLocal: true,
    includeAPI: true,
    localLimit: 10,
    apiLimit: openFoodLimit,
    usdaLimit,
    debounceMs: 600,
  });

  const activeTab =
    (!searchMode.showMealsTab && activeFilter === 'meals') ||
    (activeFilter === 'openfood' && resultsBySource.api.length === 0) ||
    (activeFilter === 'usda' && resultsBySource.usda.length === 0) ||
    (activeFilter === 'cnf' && resultsBySource.cnf.length === 0)
      ? 'all'
      : activeFilter;

  const cnfFirst = useMemo(() => prefersCnfFirst(Localization.getLocales()[0]?.regionCode), []);
  const formatStorageSize = useStorageSizeFormatter();

  useKeepScreenAwake('food-search-api', visible && isLoadingAPI);

  const [showCancelSearch, setShowCancelSearch] = useKeyedState(
    () => false,
    [searchQuery, isLoadingAPI, isInitialLoad, hasApiResults]
  );

  useEffect(() => {
    if (!searchQuery.trim() || (!isLoadingAPI && !isInitialLoad) || hasApiResults) {
      return;
    }

    const timer = setTimeout(() => setShowCancelSearch(true), 10_000);
    return () => clearTimeout(timer);
  }, [searchQuery, isLoadingAPI, isInitialLoad, hasApiResults, setShowCancelSearch]);

  const handleCancelSearch = useCallback(() => {
    cancelSearch();
    setSearchQuery('');
    setShowCancelSearch(false);
  }, [cancelSearch, setSearchQuery, setShowCancelSearch]);

  const [suggestedFoods, setSuggestedFoods] = useState<FoodItem[] | null>(null);
  const [isLoadingSuggested, setIsLoadingSuggested] = useState(false);
  const [suggestedTitle, setSuggestedTitle] = useState('');

  const {
    foods: favoriteFoodsRaw,
    isLoading: isLoadingFavorites,
    isLoadingMore: isLoadingMoreFavorites,
    hasMore: hasMoreFavoriteFoods,
    loadMore: loadMoreFavoriteFoods,
    totalCount: favoriteFoodsCount,
    error: favoriteFoodsError,
  } = useFavoriteFoods({
    visible: visible && !searchQuery,
    initialLimit: 10,
    batchSize: 10,
    enableReactivity: true,
  });
  const {
    meals,
    isLoading: isLoadingMeals,
    isLoadingMore: isLoadingMoreMeals,
    hasMore: hasMoreMeals,
    loadMore: loadMoreMeals,
    totalCount: mealsTotalCount,
  } = useMeals({
    mode: 'list',
    visible,
    initialLimit: 10,
    batchSize: 10,
    sortBy: 'created_at',
    sortOrder: 'desc',
    enableReactivity: true,
  }) as UseMealsResultBasic;
  const [mealCardsData, setMealCardsData] = useState<MealCardData[]>([]);

  useEffect(() => {
    let mounted = true;

    const loadSuggestions = async () => {
      if (!visible || searchQuery) {
        if (mounted) {
          setSuggestedFoods(null);
        }

        return;
      }

      setIsLoadingSuggested(true);

      try {
        let titleKey = 'foodSearch.commonFoods';

        if (mealType === 'breakfast') {
          titleKey = 'foodSearch.commonBreakfastFoods';
        } else if (mealType === 'lunch') {
          titleKey = 'foodSearch.commonLunchFoods';
        } else if (mealType === 'snack') {
          titleKey = 'foodSearch.commonSnackFoods';
        } else if (mealType === 'dinner') {
          titleKey = 'foodSearch.commonDinnerFoods';
        }

        const byMeal = await NutritionService.getMostEatenFoodsByMealType(mealType, 5);
        let foodsArr = byMeal.map((r) => r.food).filter(Boolean);

        if (!foodsArr || foodsArr.length === 0) {
          const most = await NutritionService.getMostEatenFoods(5);
          foodsArr = most.map((r) => r.food).filter(Boolean);
          titleKey = 'foodSearch.yourFavoriteFoods';
        }

        if (mounted) {
          setSuggestedTitle(t(titleKey));
        }

        const mapped = foodsArr.map(
          (f) =>
            ({
              id: f.id,
              name: f.name ?? t('food.generic'),
              description: t('food.descriptionFormat', {
                brand: f.brand || t('foodSearch.customFoodLabel'),
                calories: formatEnergyWithUnit(
                  resolveRoundedPer100gCaloriesForDisplay({
                    calories: f.calories,
                    protein: f.protein,
                    carbs: f.carbs,
                    fat: f.fat,
                    fiber: f.fiber,
                  })
                ),
                amount: units === 'imperial' ? Math.round(gramsToDisplay(100, units)) : 100,
                unit: t(getMassUnitI18nKey(units)),
              }),
              brand: (f as any).brand,
              serving_size: portion100gName,
              calories: f.calories,
              protein: f.protein,
              carbs: f.carbs,
              fat: f.fat,
              fiber: f.fiber,
              source: 'local',
              imageUrl: f.imageUrl ? f.imageUrl : undefined,
              iconName: f.imageUrl ? undefined : 'utensils-crossed',
              iconColor: theme.colors.accent.primary,
              iconBgColor: theme.colors.accent.primary10,
              _raw: f,
            }) as FoodItem
        );

        if (mounted) {
          setSuggestedFoods(mapped);
        }
      } catch (err) {
        console.error('Error loading suggested foods:', err);
        if (mounted) {
          setSuggestedFoods([]);
        }
      } finally {
        if (mounted) {
          setIsLoadingSuggested(false);
        }
      }
    };

    void loadSuggestions();

    return () => {
      mounted = false;
    };
  }, [
    visible,
    searchQuery,
    mealType,
    t,
    formatEnergyWithUnit,
    units,
    theme.colors.accent.primary,
    theme.colors.accent.primary10,
    portion100gName,
  ]);

  const favoriteFoods = useMemo(() => {
    return favoriteFoodsRaw.map(
      (f) =>
        ({
          id: f.id,
          name: f.name ?? t('food.generic'),
          description: t('food.descriptionFormat', {
            brand: f.brand || t('foodSearch.customFoodLabel'),
            calories: formatEnergyWithUnit(
              resolveRoundedPer100gCaloriesForDisplay({
                calories: f.calories,
                protein: f.protein,
                carbs: f.carbs,
                fat: f.fat,
                fiber: f.fiber,
              })
            ),
            amount: units === 'imperial' ? Math.round(gramsToDisplay(100, units)) : 100,
            unit: t(getMassUnitI18nKey(units)),
          }),
          brand: f.brand,
          serving_size: portion100gName,
          calories: f.calories,
          protein: f.protein,
          carbs: f.carbs,
          fat: f.fat,
          fiber: f.fiber,
          source: 'local',
          imageUrl: f.imageUrl ? f.imageUrl : undefined,
          iconName: f.imageUrl ? undefined : 'utensils-crossed',
          iconColor: theme.colors.accent.primary,
          iconBgColor: theme.colors.accent.primary10,
          _raw: f,
        }) as FoodItem
    );
  }, [
    favoriteFoodsRaw,
    t,
    formatEnergyWithUnit,
    units,
    theme.colors.accent.primary,
    theme.colors.accent.primary10,
    portion100gName,
  ]);

  useEffect(() => {
    const transformMeals = async () => {
      if (meals.length === 0) {
        setMealCardsData([]);
        return;
      }

      try {
        const transformed = (await withMealTotals(meals)).map(({ meal, totals: nutrients }) => {
          return {
            meal,
            name: meal.name ?? '',
            description: meal.description || undefined,
            imageUrl: meal.imageUrl || undefined,
            calories: nutrients.calories,
            protein: nutrients.protein,
            carbs: nutrients.carbs,
            fat: nutrients.fat,
          };
        });
        setMealCardsData(transformed);
      } catch (error) {
        console.error('Error transforming meals:', error);
        setMealCardsData([]);
      }
    };

    void transformMeals();
  }, [meals]);

  const handleMealSelect = (meal: Meal) => {
    setSelectedMeal(meal);
    setIsMealDetailsVisible(true);
  };

  const filteredMealCardsData = useMemo(() => {
    if (!searchQuery.trim()) {
      return mealCardsData;
    }

    const q = searchQuery.trim().toLowerCase();
    return mealCardsData.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.description && m.description.toLowerCase().includes(q))
    );
  }, [mealCardsData, searchQuery]);

  const formatCount = useCallback((count: number): string => {
    return count > 99 ? '99+' : count.toString();
  }, []);

  const filteredResults = useMemo(() => {
    switch (activeTab) {
      case 'myFoods':
        return resultsBySource.local;
      case 'openfood':
        return resultsBySource.api;
      case 'usda':
        return resultsBySource.usda;
      case 'cnf':
        return resultsBySource.cnf;
      case 'all':
      default:
        return resultsBySource.all;
    }
  }, [activeTab, resultsBySource]);

  const FILTER_TABS = useMemo(() => {
    return [
      { id: 'all', label: `${t('foodSearch.filters.allResults')} (${resultsBySource.all.length})` },
      {
        id: 'myFoods',
        label: `${t('foodSearch.filters.favorites')} (${formatCount(favoriteFoodsCount)})`,
      },
      ...(resultsBySource.api.length > 0
        ? [
            {
              id: 'openfood' as const,
              label: `${t('foodSearch.filters.openFoodFacts')} (${resultsBySource.api.length})`,
            },
          ]
        : []),
      ...(resultsBySource.usda.length > 0
        ? [
            {
              id: 'usda' as const,
              label: `${t('foodSearch.filters.usda')} (${resultsBySource.usda.length})`,
            },
          ]
        : []),
      ...(resultsBySource.cnf.length > 0
        ? [
            {
              id: 'cnf' as const,
              label: `${t('foodSearch.filters.cnf')} (${resultsBySource.cnf.length})`,
            },
          ]
        : []),
      ...(!searchMode.showMealsTab
        ? []
        : [
            {
              id: 'meals',
              label: getMealsTabLabel({
                searchQuery,
                filteredCount: filteredMealCardsData.length,
                totalCount: mealsTotalCount,
                t,
              }),
            },
          ]),
    ];
  }, [
    t,
    searchMode.showMealsTab,
    resultsBySource.all.length,
    resultsBySource.api.length,
    resultsBySource.usda.length,
    resultsBySource.cnf.length,
    formatCount,
    favoriteFoodsCount,
    searchQuery,
    filteredMealCardsData.length,
    mealsTotalCount,
  ]);

  const handleFoodClick = (food: UnifiedFoodResult) => {
    const foodItem: FoodItem = {
      ...food,
      iconName: food.source === 'local' ? 'utensils-crossed' : undefined,
      iconColor: food.source === 'local' ? theme.colors.accent.primary : undefined,
      iconBgColor: food.source === 'local' ? theme.colors.accent.primary10 : undefined,
    };

    // Always close the history modal before opening food details — if it was open,
    // leaving it visible would stack two native modal windows and block touches.
    setIsRecentNutritionHistoryModalVisible(false);

    if (onFoodPicked) {
      onFoodPicked(foodItem);
      return;
    }

    setSelectedFood(foodItem);
    setIsFoodDetailsVisible(true);
  };

  const mealLabel = t(`food.meals.${mealType === 'snack' ? 'snacks' : mealType}`);

  const handleConfirmSameAsYesterday = useCallback(async () => {
    if (!yesterdayMealData || yesterdayMealData.logs.length === 0) {
      return;
    }

    const targetDate = withCurrentTimeOnDay(localCalendarDayDate(logDate ?? new Date()));
    setIsAddingSameAsYesterday(true);
    try {
      await NutritionService.logFoods(
        yesterdayMealData.logs.map((log) => ({
          foodId: log.foodId,
          date: targetDate,
          mealType,
          amount: log.amount,
          portionId: log.portionId,
        }))
      );

      onFoodSelect?.({} as FoodItem);
      onFirstNutritionLog?.();
      onFoodTracked?.();
      closeAfterNested();
      confirmHaptic();
    } catch (err) {
      handleError(err, 'FoodSearchModal.handleSameAsYesterday', {
        snackbarMessage: t('foodSearch.sameAsYesterdayError'),
      });
    } finally {
      setIsAddingSameAsYesterday(false);
    }
  }, [
    yesterdayMealData,
    mealType,
    logDate,
    onFoodSelect,
    onFirstNutritionLog,
    onFoodTracked,
    closeAfterNested,
    t,
  ]);

  const { rows, endReached } = buildFoodSearchRows<FoodItem, MealCardData>({
    t,
    searchQuery,
    activeFilter: activeTab as FoodSearchFilter,
    search: {
      isInitialLoad,
      isLoadingLocal,
      isLoadingAPI,
      hasLocalResults,
      hasApiResults,
      localCount,
      apiCount,
      apiError: !!apiError,
      usdaError: !!usdaError,
      showCancel: showCancelSearch,
      firstResolvedApi,
      results: {
        local: resultsBySource.local,
        api: resultsBySource.api,
        usda: resultsBySource.usda,
        cnf: resultsBySource.cnf,
      },
      cnfFirst,
      cnfNotice:
        cnfStatus === 'notInstalled' || cnfStatus === 'downloading' || cnfStatus === 'failed'
          ? cnfStatus
          : null,
      filteredCount: filteredResults.length,
      paging: {
        local: { hasMore: hasMoreLocal, isLoadingMore: isLoadingMoreLocal },
        openfood: { hasMore: hasMoreAPI, isLoadingMore: isLoadingMoreAPI },
        usda: { hasMore: hasMoreUSDA, isLoadingMore: isLoadingMoreUSDA },
        cnf: { hasMore: hasMoreCnf, isLoadingMore: false },
      },
    },
    favorites: {
      foods: favoriteFoods,
      isLoading: isLoadingFavorites,
      hasError: !!favoriteFoodsError,
      paging: { hasMore: hasMoreFavoriteFoods, isLoadingMore: isLoadingMoreFavorites },
    },
    meals: {
      all: mealCardsData,
      filtered: filteredMealCardsData,
      isLoading: isLoadingMeals,
      paging: { hasMore: hasMoreMeals, isLoadingMore: isLoadingMoreMeals },
    },
    recent: recentFoods,
    canCreate: !!onCreatePress,
    showYesterday:
      !searchMode.isPick &&
      !isLoadingYesterday &&
      !hasItemsTrackedForSelectedDate &&
      !!yesterdayMealData &&
      yesterdayMealData.logs.length > 0,
    suggested: { title: suggestedTitle, foods: suggestedFoods, isLoading: isLoadingSuggested },
  });

  const pagers: Record<PagedSource, { load: () => void; isLoadingMore: boolean }> = {
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    local: { load: loadMoreLocal, isLoadingMore: isLoadingMoreLocal },
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    openfood: { load: loadMoreAPI, isLoadingMore: isLoadingMoreAPI },
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    usda: { load: loadMoreUSDA, isLoadingMore: isLoadingMoreUSDA },
    cnf: { load: loadMoreCnf, isLoadingMore: false },
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    favorites: { load: loadMoreFavoriteFoods, isLoadingMore: isLoadingMoreFavorites },
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    meals: { load: loadMoreMeals, isLoadingMore: isLoadingMoreMeals },
  };

  const handleEndReached = () => {
    if (endReached && !pagers[endReached].isLoadingMore) {
      pagers[endReached].load();
    }
  };

  const sourceDividerStyle: Record<ResultSource, { icon: LucideIcon; color: string }> = {
    local: { icon: UtensilsCrossed, color: theme.colors.accent.primary },
    openfood: { icon: Globe, color: theme.colors.text.tertiary },
    usda: { icon: Landmark, color: theme.colors.text.tertiary },
    cnf: { icon: BookOpen, color: theme.colors.text.tertiary },
  };

  const renderRow = ({
    item: row,
    index,
  }: ListRenderItemInfo<FoodSearchRow<FoodItem, MealCardData>>) => {
    switch (row.kind) {
      case 'header':
        return (
          <View style={index === 0 ? undefined : { paddingTop: theme.spacing.padding.base }}>
            <SectionHeader
              title={row.title}
              icon={row.icon === 'suggested' ? Lightbulb : undefined}
              rightAction={
                row.action === 'viewAllRecent'
                  ? {
                      label: t('foodSearch.viewAll'),
                      onPress: () => setIsRecentNutritionHistoryModalVisible(true),
                    }
                  : undefined
              }
            />
          </View>
        );
      case 'sourceDivider': {
        const { icon: Icon, color } = sourceDividerStyle[row.source];
        const line = row.source === 'local' ? 'bg-accent-primary/20' : 'bg-text-tertiary/30';
        return (
          <View className="mb-3 flex-row items-center gap-2 pt-2">
            <View className={`h-0.5 flex-1 ${line}`} />
            <View className="flex-row items-center gap-2">
              <Icon size={theme.iconSize.sm} color={color} />
              <Text className="text-xs font-medium" style={{ color }}>
                {row.label}
              </Text>
            </View>
            <View className={`h-0.5 flex-1 ${line}`} />
          </View>
        );
      }

      case 'food': {
        let food: ComponentProps<typeof FoodSearchItemCard>['food'] = row.food;
        if (row.decoration === 'local') {
          food = {
            ...row.food,
            iconName: 'utensils-crossed',
            iconColor: theme.colors.accent.primary,
            iconBgColor: theme.colors.accent.primary10,
          };
        } else if (
          row.decoration === 'usda' ||
          row.decoration === 'cnf' ||
          (row.decoration === 'api' && !row.food.imageUrl)
        ) {
          food = { ...row.food, iconComponent: searchSessionIcon };
        }

        return (
          <View className="pb-1.5">
            <FoodSearchItemCard
              index={index}
              food={food}
              onAddPress={() => handleFoodClick(row.food)}
              intuitiveMode={intuitiveEatingMode}
            />
          </View>
        );
      }

      case 'meal':
        return (
          <View className="pb-1.5">
            <MealSearchCard
              index={index}
              mealData={row.mealData}
              onAddPress={() => handleMealSelect(row.mealData.meal)}
              intuitiveMode={intuitiveEatingMode}
            />
          </View>
        );
      case 'sourceError':
        return (
          <View
            className="mb-4 overflow-hidden rounded-control border"
            style={{
              backgroundColor: theme.colors.status.error10,
              borderColor: theme.colors.status.error + '33',
            }}
          >
            <View className="flex-row items-center gap-3 p-3">
              <AlertTriangle size={theme.iconSize.sm} color={theme.colors.status.error} />
              <Text
                className="flex-1 text-xs font-medium"
                style={{ color: theme.colors.status.error }}
              >
                {t(
                  row.source === 'openfood'
                    ? 'foodSearch.errorLoadingAPI'
                    : 'foodSearch.errorLoadingUSDA'
                )}
              </Text>
            </View>
            <View className="items-center px-3 pb-3">
              <Button
                label={t('foodSearch.retrySearch')}
                onPress={row.source === 'openfood' ? retryAPI : retryUSDA}
                size="sm"
                variant="outline"
                width="full"
              />
            </View>
          </View>
        );
      case 'cnfNotice':
        return (
          <SkinBox
            className="mb-4 flex-row items-center gap-3 rounded-control border p-3"
            style={{
              backgroundColor: theme.colors.background.card,
              borderColor: theme.colors.border.light,
            }}
          >
            <Text className="flex-1 text-xs text-text-secondary">
              {row.status === 'notInstalled'
                ? t(CNF_NOTICE_KEYS.notInstalled, { size: formatStorageSize(CNF_DATASET.bytes) })
                : t(CNF_NOTICE_KEYS[row.status])}
            </Text>
            {row.status === 'downloading' ? (
              <ActivityIndicator size="small" color={theme.colors.accent.primary} />
            ) : (
              <View className="shrink-0">
                <Button
                  label={t(
                    row.status === 'failed'
                      ? 'foodSearch.cnfNotice.retry'
                      : 'foodSearch.cnfNotice.download'
                  )}
                  onPress={() =>
                    inBackground(cnfCatalogueStore.download(), 'FoodSearchModal.cnfDownload')
                  }
                  size="sm"
                  variant="outline"
                  width="full"
                />
              </View>
            )}
          </SkinBox>
        );
      case 'loading':
        return (
          <View
            className={`flex items-center justify-center ${row.size === 'large' ? 'py-12' : 'py-4'}`}
          >
            <ActivityIndicator size={row.size} color={theme.colors.accent.primary} />
            {row.label ? (
              <Text className="mt-2 text-sm text-text-secondary">{row.label}</Text>
            ) : null}
            {row.cancellable ? (
              <View className="mt-4">
                <Button
                  label={t('foodSearch.cancelSearch')}
                  onPress={handleCancelSearch}
                  size="sm"
                  variant="outline"
                />
              </View>
            ) : null}
          </View>
        );
      case 'message':
        return (
          <View className="py-8">
            <Text className="text-center text-text-secondary">{row.text}</Text>
            {row.hint ? (
              <Text className="mt-2 text-center text-sm text-text-tertiary">{row.hint}</Text>
            ) : null}
          </View>
        );
      case 'create':
        return (
          <ListAddButton
            label={t('foodSearch.createNamed', { name: row.name })}
            onPress={() => onCreatePress?.(row.name)}
          />
        );
      case 'showMore':
        return (
          <View className="pb-4 pt-1.5">
            <Button
              label={row.label}
              onPress={pagers[row.source].load}
              size="sm"
              variant="outline"
              disabled={row.loading}
              loading={row.loading}
              width="full"
            />
          </View>
        );
      case 'loadingMore':
        return (
          <View className="items-center py-4">
            <ActivityIndicator size="small" color={theme.colors.accent.primary} />
          </View>
        );
      case 'yesterday':
        return yesterdayMealData ? (
          <SameAsYesterdayCard
            yesterdayMealData={yesterdayMealData}
            mealLabel={mealLabel}
            onAddAllPress={() => setConfirmSameAsYesterdayVisible(true)}
          />
        ) : null;
    }
  };

  const headerRight = onCreatePress ? (
    <TextButton
      label={t('foodSearch.createFood')}
      onPress={() => onCreatePress(searchQuery.trim() || undefined)}
    />
  ) : undefined;

  return (
    <>
      <FullScreenModal
        visible={visible}
        onClose={onClose}
        title={
          searchMode.isPick
            ? t('food.estimateReview.chooseFood')
            : t('food.meals.addFoodTo', { meal: mealLabel })
        }
        headerRight={headerRight}
        scrollable={false}
      >
        <View className="h-4" />
        <View className="flex-1 bg-bg-primary">
          <View className="border-b border-border-light bg-bg-primary px-4 pb-2">
            <View className="relative">
              <View
                className="absolute inset-y-0 left-0 z-10 items-center justify-center pl-3.5"
                style={{ pointerEvents: 'none' }}
              >
                <Search
                  size={theme.iconSize.md}
                  color={searchQuery ? theme.colors.accent.primary : theme.colors.text.secondary}
                />
              </View>
              {isPlated(theme.skin) ? (
                <FieldSurface focused={searchQuery.length > 0} className="w-full">
                  <TextInput
                    placeholder={t('food.addFoodModal.searchFood.title')}
                    placeholderTextColor={theme.colors.text.secondary}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    onSubmitEditing={triggerNow}
                    returnKeyType="search"
                    className={`w-full bg-transparent py-3.5 pl-11 text-base text-text-primary ${onBarcodeScanPress ? 'pr-10' : ''}`}
                    autoFocus
                  />
                </FieldSurface>
              ) : (
                <TextInput
                  placeholder={t('food.addFoodModal.searchFood.title')}
                  placeholderTextColor={theme.colors.text.secondary}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onSubmitEditing={triggerNow}
                  returnKeyType="search"
                  className={`w-full rounded-card border border-border-light bg-bg-tint py-3.5 pl-11 text-base text-text-primary ${onBarcodeScanPress ? 'pr-10' : ''}`}
                  style={{
                    backgroundColor: theme.colors.background.card,
                    borderColor: searchQuery
                      ? theme.colors.accent.primary30
                      : theme.colors.border.light,
                  }}
                  autoFocus
                />
              )}
              {onBarcodeScanPress ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.a11y.scanBarcode')}
                  className="absolute inset-y-0 right-0 items-center justify-center pr-2"
                  onPress={onBarcodeScanPress}
                  hitSlop={12}
                >
                  <View className="rounded-control p-1.5">
                    <QrCode size={theme.iconSize.lg} color={theme.colors.text.secondary} />
                  </View>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View className="border-b border-border-light bg-bg-primary">
            <UnderlineTabs tabs={FILTER_TABS} activeTab={activeTab} onTabChange={setActiveFilter} />
          </View>

          <FlatList
            data={rows}
            keyExtractor={(row) => row.key}
            renderItem={renderRow}
            onEndReached={handleEndReached}
            onEndReachedThreshold={0.5}
            keyboardShouldPersistTaps="handled"
            className="flex-1 bg-bg-primary"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              backgroundColor: theme.colors.background.primary,
              padding: theme.spacing.padding.base,
              paddingBottom: theme.spacing.padding['80'],
            }}
          />
        </View>

        <NestedModalScope closer={nested}>
          {selectedFood ? (
            <FoodMealTrackingDetailsModal
              visible={isFoodDetailsVisible}
              onClose={() => {
                setIsFoodDetailsVisible(false);
                setSelectedFood(null);
              }}
              barcode={
                selectedFood.source === 'local' ||
                selectedFood.source === 'usda' ||
                selectedFood.source === 'cnf'
                  ? undefined
                  : selectedFood.id
              }
              source={selectedFood.source}
              productFromSearch={productFromSearchFor(selectedFood)}
              food={selectedFood.source === 'local' ? (selectedFood._raw as any) : undefined}
              initialMealType={mealType}
              initialDate={logDate}
              initialServingSize={selectedFood.lastGramWeight}
              onAddFood={(data) => {
                onFoodSelect?.({
                  ...selectedFood,
                  servingSize: data.servingSize,
                  meal: data.meal,
                  date: data.date,
                } as any);

                setIsFoodDetailsVisible(false);
                setSelectedFood(null);
              }}
              onNutritionLogTracked={onFirstNutritionLog}
              onFoodTracked={() => {
                setSearchQuery('');
                onFoodTracked?.();
                closeAfterNested();
              }}
              isAiEnabled={isAiEnabled}
            />
          ) : null}

          {selectedMeal ? (
            <FoodMealTrackingDetailsModal
              visible={isMealDetailsVisible}
              onClose={() => {
                setIsMealDetailsVisible(false);
                setSelectedMeal(null);
              }}
              meal={selectedMeal}
              initialMealType={mealType}
              initialDate={logDate}
              onLogMeal={(data) => {
                onFoodSelect?.({
                  id: selectedMeal.id,
                  name: selectedMeal.name || '',
                  meal: data.meal,
                  date: data.date,
                } as any);

                setIsMealDetailsVisible(false);
                setSelectedMeal(null);
              }}
              onNutritionLogTracked={onFirstNutritionLog}
              onFoodTracked={() => {
                setSearchQuery('');
                onFoodTracked?.();
                closeAfterNested();
              }}
              isAiEnabled={isAiEnabled}
            />
          ) : null}
          <RecentNutritionHistoryModal
            visible={isRecentNutritionHistoryModalVisible}
            onClose={() => setIsRecentNutritionHistoryModalVisible(false)}
            onFoodClick={handleFoodClick}
            portion100gName={portion100gName}
            mealType={mealType}
            intuitiveMode={intuitiveEatingMode}
          />

          <ConfirmationModal
            visible={confirmSameAsYesterdayVisible}
            onClose={() => setConfirmSameAsYesterdayVisible(false)}
            onConfirm={handleConfirmSameAsYesterday}
            title={t('foodSearch.confirmTrackSameAsYesterdayTitle')}
            message={t('foodSearch.confirmTrackSameAsYesterdayMessage', { meal: mealLabel })}
            confirmLabel={t('common.confirm')}
            variant="primary"
            isLoading={isAddingSameAsYesterday}
          />
        </NestedModalScope>

        {children}
      </FullScreenModal>
    </>
  );
}
