import {
  Archive,
  ArchiveRestore,
  Pencil,
  QrCode,
  Search,
  Share2,
  Trash2,
  Utensils,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useHasCamera } from '@/components/CameraView';
import { MealItemCard } from '@/components/cards/MealItemCard';
import { DraftRestoredNotice } from '@/components/DraftRestoredNotice';
import { FilterTabs } from '@/components/FilterTabs';
import { MealPhotoAttachments } from '@/components/nutrition/MealPhotoAttachments';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { HeaderCreateButton } from '@/components/theme/HeaderCreateButton';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { TextInput } from '@/components/theme/TextInput';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSnackbar } from '@/context/SnackbarContext';
import type { MealType } from '@/database/models';
import Meal from '@/database/models/Meal';
import { FoodService } from '@/database/services/FoodService';
import { resolveMeals, withMealTotals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useMeals, type UseMealsResultBasic } from '@/hooks/useMeals';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useShareLink } from '@/hooks/useShareLink';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import i18n from '@/lang/lang';
import AiService from '@/services/AiService';
import { describeAiError } from '@/utils/aiErrors';
import { aiIngredientMacrosPer100g } from '@/utils/carbsConvention';
import { reportAiError } from '@/utils/coachAI';
import { estimateNutritionFromPhoto, trackMeal } from '@/utils/coachMealEstimate';
import type { MacroGrams } from '@/utils/dominantMacro';
import { keptPhoto } from '@/utils/drafts/keptPhoto';
import { mealPhotoDraftSchema } from '@/utils/drafts/schemas';
import { fromStoredPhotoDraft, toStoredPhotoDraft } from '@/utils/drafts/storedPhotoDraft';
import { copyImageToDocumentDirectory, deleteFoodImage, readFileAsStringAsync } from '@/utils/file';
import { VOLUME_UNIT_LABEL_KEYS } from '@/utils/foodAmountEntry';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import {
  type MealEstimateProgressLine,
  mealEstimateProgressLine,
} from '@/utils/mealEstimateProgress';
import {
  EMPTY_MEAL_PHOTO_DRAFT,
  hasDraftInput,
  mealPhotoDraftReducer,
} from '@/utils/mealPhotoDraft';
import { formatRecipeLines } from '@/utils/recipeShareText';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { runWithUndo } from '@/utils/undoSnackbar';

import { AddMealModal } from './AddMealModal';
import { AINutritionTrackingContextModal } from './AINutritionTrackingContextModal';
import { ConfirmationModal } from './ConfirmationModal';
import { CreateMealModal } from './CreateMealModal';
import DynamicMealCreatorModal from './DynamicMealCreatorModal';
import { FoodMealTrackingDetailsModal } from './FoodMealTrackingDetailsModal';
import { FullScreenModal } from './FullScreenModal';
import { OpticalReceiveModal } from './OpticalReceiveModal';
import { ShareOpticalSendModal } from './ShareOpticalSendModal';

type MealCardData = {
  isFavorite: boolean;
  id: string;
  title: string;
  tags: MealTag[];
  calories: number;
  macros: {
    protein: string;
    carbs: string;
    fat: string;
  };
  imageUrl?: string;
  macroGrams: MacroGrams;
};

type MealTag = { id: MealTagId; label: string };

type MealTagId = 'breakfast' | 'dinner' | 'high-protein' | 'keto' | 'lunch' | 'vegetarian';

const MEAL_TAG_LABEL_KEYS: Record<MealTagId, string> = {
  breakfast: 'meals.tags.breakfast',
  dinner: 'meals.tags.dinner',
  'high-protein': 'meals.tags.highProtein',
  keto: 'meals.tags.ketoFriendly',
  lunch: 'meals.tags.lunch',
  vegetarian: 'meals.tags.vegetarian',
};

const deriveTags = (
  nutrients: { protein: number; carbs: number; fat: number },
  name: string,
  description?: string
): MealTag[] => {
  const ids: MealTagId[] = [];

  if (nutrients.protein >= 40) {
    ids.push('high-protein');
  }

  if (nutrients.carbs < 20) {
    ids.push('keto');
  }

  const fullText = `${name} ${description || ''}`.toLowerCase();
  if (
    fullText.includes('vegetarian') ||
    (fullText.includes('egg') && !fullText.includes('chicken') && !fullText.includes('salmon'))
  ) {
    ids.push('vegetarian');
  }

  const lowerName = name.toLowerCase();
  if (
    lowerName.includes('breakfast') ||
    lowerName.includes('oatmeal') ||
    lowerName.includes('toast')
  ) {
    ids.push('breakfast');
  } else if (lowerName.includes('lunch') || lowerName.includes('bowl')) {
    ids.push('lunch');
  } else if (lowerName.includes('dinner') || lowerName.includes('salad')) {
    ids.push('dinner');
  }

  return ids.map((id) => ({ id, label: i18n.t(MEAL_TAG_LABEL_KEYS[id]) }));
};

type MyMealsModalProps = {
  visible: boolean;
  onClose: () => void;
  initialMealType?: MealType;
};

const EMPTY_MEALS: never[] = [];

async function estimateMealFromPhotos(
  config: Parameters<typeof estimateNutritionFromPhoto>[0],
  photos: readonly string[],
  context: { description: string; tags: string[] },
  onProgress: Parameters<typeof estimateNutritionFromPhoto>[3]
) {
  const images = await Promise.all(
    photos.map((uri) =>
      readFileAsStringAsync(uri, { encoding: 'base64' } as { encoding: 'base64' })
    )
  );

  return estimateNutritionFromPhoto(config, images, context, onProgress);
}

function MealSeparator() {
  return <View className="h-3" />;
}

export default function MyMealsModal({ visible, onClose, initialMealType }: MyMealsModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const { closeAfterNested } = nested;
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const theme = useTheme();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { formatMass } = useFoodMass();
  const { shareText } = useNativeShareText();
  const { shareLinkLines } = useShareLink();
  const { isAiConfigured, isAiMealPhotoEnabled } = useSettings();
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [createMealName, setCreateMealName] = useState<string | undefined>(undefined);

  const FILTER_TABS = [
    { id: 'all', label: t('meals.filters.all') },
    { id: 'high-protein', label: t('meals.filters.highProtein') },
    { id: 'breakfast', label: t('meals.filters.breakfast') },
    { id: 'lunch', label: t('meals.filters.lunch') },
    { id: 'archived', label: t('meals.filters.archived') },
  ] satisfies { id: 'all' | 'archived' | MealTagId; label: string }[];
  const [addMealModalVisible, setAddMealModalVisible] = useSubModalVisibility(visible);
  const [createMealModalVisible, setCreateMealModalVisible] = useSubModalVisibility(visible);
  const [dynamicMealCreatorVisible, setDynamicMealCreatorVisible] = useSubModalVisibility(visible);
  const [logMealModalVisible, setLogMealModalVisible] = useSubModalVisibility(visible);
  const [selectedMealForLogging, setSelectedMealForLogging] = useSubModalState<Meal | null>(
    visible,
    null
  );
  const [menuMealId, setMenuMealId] = useSubModalState<string | null>(visible, null);
  const [editMealId, setEditMealId] = useSubModalState<string | null>(visible, null);
  const [deleteMealId, setDeleteMealId] = useSubModalState<string | null>(visible, null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isGeneratingMealAI, setIsGeneratingMealAI] = useState(false);
  const [mealProgress, setMealProgress] = useState<MealEstimateProgressLine | null>(null);
  const [generateMealContextVisible, setGenerateMealContextVisible] =
    useSubModalVisibility(visible);
  const [generateDraft, setGenerateDraft] = useSubModalState(visible, EMPTY_MEAL_PHOTO_DRAFT);
  const [generateResetKey, setGenerateResetKey] = useState(0);
  const savedGeneration = useFormDraft({
    kind: 'generatedMeal',
    schema: mealPhotoDraftSchema,
    visible,
    enabled: true,
    isDirty: hasDraftInput(generateDraft),
    data: toStoredPhotoDraft(generateDraft),
    onRestore: (saved) => setGenerateDraft(fromStoredPhotoDraft(saved)),
  });
  const completeGeneration = savedGeneration.complete;
  const handleStartOverGeneration = () => {
    savedGeneration.startOver();
    setGenerateDraft(EMPTY_MEAL_PHOTO_DRAFT);
    setGenerateResetKey((key) => key + 1);
  };

  const [sendMealId, setSendMealId] = useSubModalState<string | null>(visible, null);
  const [importVisible, setImportVisible] = useSubModalVisibility(visible);
  const hasCamera = useHasCamera();

  useKeepScreenAwake('my-meals-ai-generation', visible && isGeneratingMealAI);

  const { meals, isLoading, isLoadingMore, hasMore, loadMore, refresh } = useMeals({
    mode: 'list',
    initialLimit: 10,
    batchSize: 10,
    getAll: false,
    sortBy: 'name',
    sortOrder: 'asc',
    scope: activeFilter === 'archived' ? 'archived' : 'active',
    visible,
  }) as UseMealsResultBasic;

  const [mealCardsData, setMealCardsData] = useKeyedState<MealCardData[]>(
    (previous) => (isLoading ? [] : (previous?.value ?? [])),
    [isLoading]
  );
  const [isTransforming, setIsTransforming] = useState(false);

  const mealsMap = useMemo(() => {
    const map = new Map<string, Meal>();
    meals.forEach((meal) => {
      map.set(meal.id, meal);
    });
    return map;
  }, [meals]);

  useEffect(() => {
    let cancelled = false;
    const transformMeals = async () => {
      if (meals.length === 0) {
        setMealCardsData([]);
        setIsTransforming(false);
        return;
      }

      setIsTransforming(true);
      try {
        const transformedMeals = (await withMealTotals(meals)).map(
          ({ meal, totals: nutrients }) => {
            const tags = deriveTags(nutrients, meal.name ?? '', meal.description);

            return {
              id: meal.id,
              isFavorite: meal.isFavorite,
              title: meal.name ?? t('meals.untitledMeal'),
              tags,
              calories: nutrients.calories,
              macros: {
                protein: t('common.weightFormatG', {
                  value: formatRoundedDecimal(nutrients.protein, 2),
                }),
                carbs: t('common.weightFormatG', {
                  value: formatRoundedDecimal(nutrients.carbs, 2),
                }),
                fat: t('common.weightFormatG', {
                  value: formatRoundedDecimal(nutrients.fat, 2),
                }),
              },
              imageUrl: meal.imageUrl ?? undefined,
              macroGrams: nutrients,
            };
          }
        );
        if (!cancelled) {
          setMealCardsData(transformedMeals);
        }
      } catch (error) {
        handleError(error, 'MyMealsModal.transformMeals', {
          showSnackbar: false,
        });
      } finally {
        if (!cancelled) {
          setIsTransforming(false);
        }
      }
    };

    void transformMeals();

    return () => {
      cancelled = true;
    };
  }, [meals, t, formatRoundedDecimal, setMealCardsData]);

  const filteredMeals = useMemo(() => {
    let filtered = mealCardsData;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((meal) => {
        return (
          meal.title.toLowerCase().includes(query) ||
          meal.tags.some((tag) => tag.label.toLowerCase().includes(query))
        );
      });
    }

    if (activeFilter !== 'all' && activeFilter !== 'archived') {
      filtered = filtered.filter((meal) => meal.tags.some((tag) => tag.id === activeFilter));
    }

    return filtered;
  }, [mealCardsData, activeFilter, searchQuery]);

  const handleCreateMeal = () => {
    setAddMealModalVisible(false);
    setTimeout(() => setCreateMealModalVisible(true), 300);
  };

  const handleDynamicMealCreator = () => {
    setAddMealModalVisible(false);
    setTimeout(() => setDynamicMealCreatorVisible(true), 300);
  };

  const handleImportFromPhone = () => {
    setAddMealModalVisible(false);
    setTimeout(() => setImportVisible(true), 300);
  };

  const handleGenerateMealAI = useCallback(() => {
    if (isGeneratingMealAI) {
      return;
    }

    setAddMealModalVisible(false);
    setTimeout(() => setGenerateMealContextVisible(true), 300);
  }, [isGeneratingMealAI, setAddMealModalVisible, setGenerateMealContextVisible]);

  const handleGenerateMealAIWithContext = useCallback(
    async (context: { description: string; tags: string[] }) => {
      const aiConfig = await AiService.getAiConfig();
      if (!aiConfig) {
        showSnackbar('error', t('meals.generateAI.aiNotConfigured'));
        return;
      }

      setIsGeneratingMealAI(true);
      setMealProgress(null);
      const photos = isAiMealPhotoEnabled ? generateDraft.photos : [];
      try {
        const userContent = [
          context.description.trim(),
          context.tags.length > 0
            ? `${i18n.t('meals.generateAI.preferencesLabel')}: ${context.tags.join(', ')}`
            : '',
        ]
          .filter(Boolean)
          .join('. ');

        const onProgress = (progress: Parameters<typeof mealEstimateProgressLine>[0]) =>
          setMealProgress(mealEstimateProgressLine(progress));
        const result =
          photos.length > 0
            ? await estimateMealFromPhotos(aiConfig, photos, context, onProgress)
            : await trackMeal(aiConfig, userContent, undefined, onProgress);
        if (!result || result.meals.length === 0) {
          showSnackbar('error', t('meals.generateAI.errorMessage'));
          setGenerateMealContextVisible(photos.length > 0);
          return;
        }

        const allIngredients = result.meals.flatMap((m) => m.ingredients);
        const normalized = await NutritionService.normalizeAiMealIngredients(allIngredients);

        const foodItems = await Promise.all(
          normalized.map(async (ingredient) => {
            if (ingredient.foodId) {
              return { foodId: ingredient.foodId, amount: ingredient.grams };
            }

            const macros = aiIngredientMacrosPer100g(ingredient);
            const food = await FoodService.createCustomFood(ingredient.name, {
              calories: roundToDecimalPlaces(macros.calories),
              protein: roundToDecimalPlaces(macros.protein),
              carbs: roundToDecimalPlaces(macros.carbs),
              fat: roundToDecimalPlaces(macros.fat),
              fiber: roundToDecimalPlaces(macros.fiber),
            });
            return { foodId: food.id, amount: ingredient.grams };
          })
        );

        const mealName =
          context.description.trim() ||
          (photos.length > 0 ? result.meals[0].mealName : undefined) ||
          context.tags.join(', ') ||
          t('meals.customMeal');
        const imageUrl =
          photos.length > 0
            ? await copyImageToDocumentDirectory(photos[0]).catch(() => undefined)
            : undefined;
        try {
          await MealService.createMealFromFoods(
            mealName,
            foodItems,
            context.description.trim(),
            true,
            undefined,
            { imageUrl }
          );
        } catch (error) {
          if (imageUrl) {
            await deleteFoodImage(imageUrl);
          }

          throw error;
        }

        completeGeneration();
        setGenerateDraft(EMPTY_MEAL_PHOTO_DRAFT);

        triggerConfetti(ConfettiActivity.FIRST_MEAL_CREATED);
        await refresh();
      } catch (error) {
        reportAiError(error, 'MyMealsModal.handleGenerateMealAIWithContext');
        showSnackbar('error', describeAiError(error, t) ?? t('meals.generateAI.errorMessage'));
        setGenerateMealContextVisible(photos.length > 0);
      } finally {
        setIsGeneratingMealAI(false);
        setMealProgress(null);
      }
    },
    [
      completeGeneration,
      generateDraft.photos,
      isAiMealPhotoEnabled,
      refresh,
      setGenerateDraft,
      setGenerateMealContextVisible,
      showSnackbar,
      t,
      triggerConfetti,
    ]
  );

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
  };

  const handleOpenMenu = useCallback(
    (mealId: string) => {
      setMenuMealId(mealId);
    },
    [setMenuMealId]
  );

  const handleTrackMeal = (mealId: string) => {
    const meal = mealsMap.get(mealId);
    if (!meal) {
      console.error('Meal not found:', mealId);
      return;
    }

    // Close the options menu before opening the details modal so iOS does not
    // try to present two sibling modals from the same UIViewController.
    setMenuMealId(null);
    setSelectedMealForLogging(meal);
    setLogMealModalVisible(true);
  };

  const handleEditMeal = (mealId: string) => {
    // Close the options menu before opening the edit modal (iOS hierarchy fix).
    setMenuMealId(null);
    setEditMealId(mealId);
  };

  const handleDeleteMeal = (mealId: string) => {
    setMenuMealId(null);
    setDeleteMealId(mealId);
  };

  const handleArchiveMeal = async (mealId: string) => {
    setMenuMealId(null);
    await runWithUndo({
      run: async () => {
        await MealService.archiveMeal(mealId);
        await refresh();
      },
      errorMessage: t('meals.archiveError'),
      errorContext: 'meals.archiveMeal',
      message: t('meals.archiveSuccess'),
      undo: async () => {
        await MealService.unarchiveMeal(mealId);
        await refresh();
      },
      undoContext: 'meals.unarchiveMeal',
    });
  };

  const handleUnarchiveMeal = async (mealId: string) => {
    setMenuMealId(null);
    await runWithUndo({
      run: async () => {
        await MealService.unarchiveMeal(mealId);
        await refresh();
      },
      errorMessage: t('meals.unarchiveError'),
      errorContext: 'meals.unarchiveMeal',
      message: t('meals.unarchiveSuccess'),
      undo: async () => {
        await MealService.archiveMeal(mealId);
        await refresh();
      },
      undoContext: 'meals.rearchiveMeal',
    });
  };

  const handleSendMealToPhone = (mealId: string) => {
    setMenuMealId(null);
    setSendMealId(mealId);
  };

  const handleShareMealAsRecipe = useCallback(
    async (mealId: string) => {
      setMenuMealId(null);
      try {
        const data = await MealService.getMealWithFoods(mealId);
        if (!data) {
          showSnackbar('error', t('errors.somethingWentWrong'));
          return;
        }

        const { meal } = data;
        const tree = (await resolveMeals([mealId])).get(mealId)?.textLines ?? [];
        const ingredientLines = formatRecipeLines(tree, {
          food: ({ name, grams }) =>
            t('food.meals.manageMealData.shareRecipeIngredientLine', {
              amount: formatMass(grams),
              name: name || t('food.unknownFood'),
            }),
          volume: ({ name, grams, enteredUnit, enteredAmount }) =>
            t('food.meals.manageMealData.shareRecipeVolumeLine', {
              amount: formatRoundedDecimal(enteredAmount, 2),
              unit: t(VOLUME_UNIT_LABEL_KEYS[enteredUnit]),
              name: name || t('food.unknownFood'),
              weight: formatMass(grams),
            }),
          subrecipe: ({ name, grams }) =>
            t('food.meals.manageMealData.shareRecipeSubrecipeLine', {
              amount: formatMass(grams),
              name: name || t('food.recipe.deletedName'),
            }),
        });

        if (ingredientLines.length === 0) {
          showSnackbar('error', t('food.meals.manageMealData.shareRecipeNoIngredients'));
          return;
        }

        const description = meal.description?.trim() ?? '';
        const recipe =
          description.length > 0
            ? `${ingredientLines.join('\n')}\n\n${description}`
            : ingredientLines.join('\n');
        const message = [recipe, ...(await shareLinkLines({ kind: 'meal', mealId }))].join('\n');

        await shareText(message, { title: meal.name ?? undefined });
      } catch (error) {
        handleError(error, 'MyMealsModal.handleShareMealAsRecipe', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
      }
    },
    [formatMass, formatRoundedDecimal, shareLinkLines, shareText, showSnackbar, t, setMenuMealId]
  );

  const handleConfirmDelete = async () => {
    if (!deleteMealId) {
      return;
    }

    setIsDeleting(true);
    try {
      await MealService.deleteMeal(deleteMealId);
      await refresh();
    } catch (error) {
      handleError(error, 'MyMealsModal.handleConfirmDelete', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setIsDeleting(false);
      setDeleteMealId(null);
    }
  };

  const handleLogMeal = useCallback(
    async (_data: { meal: string; date: Date }) => {
      await refresh();
      setLogMealModalVisible(false);
      setSelectedMealForLogging(null);
      closeAfterNested();
    },
    [closeAfterNested, refresh, setLogMealModalVisible, setSelectedMealForLogging]
  );

  const showLoading =
    isLoading || isGeneratingMealAI || (isTransforming && mealCardsData.length === 0);
  const generatingText = mealProgress
    ? t(mealProgress.key, mealProgress.options ?? {})
    : t('meals.generateAI.generating');

  const getEmptyStateTitle = () => {
    if (searchQuery.trim()) {
      return t('meals.noMealsFound');
    }

    if (activeFilter === 'archived') {
      return t('meals.noArchivedMeals');
    }

    return activeFilter === 'all' ? t('meals.noMealsYet') : t('meals.noMealsFound');
  };

  const getEmptyStateMessage = () => {
    if (searchQuery.trim()) {
      return t('meals.noMealsMatch', { query: searchQuery });
    }

    if (activeFilter === 'archived') {
      return t('meals.noArchivedMealsDescription');
    }

    return activeFilter === 'all' ? t('meals.createFirstMeal') : t('meals.tryDifferentFilter');
  };

  const mealKeyExtractor = useCallback((meal: { id: string }) => meal.id, []);

  const pendingFavorites = useRef(new Set<string>());
  const toggleFavorite = useCallback(
    async (id: string) => {
      if (pendingFavorites.current.has(id)) {
        return;
      }

      pendingFavorites.current.add(id);
      try {
        await MealService.toggleMealFavorite(id);
      } catch (error) {
        handleError(error, 'MyMealsModal.toggleFavorite', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
      } finally {
        pendingFavorites.current.delete(id);
      }
    },
    [t]
  );

  const renderMeal = useCallback(
    ({ item: meal }: { item: (typeof filteredMeals)[number] }) => (
      <MealItemCard
        title={meal.title}
        tags={meal.tags.map((tag) => tag.label)}
        calories={meal.calories}
        macros={meal.macros}
        imageUrl={meal.imageUrl}
        macroGrams={meal.macroGrams}
        isFavorite={meal.isFavorite}
        onToggleFavorite={
          activeFilter === 'archived' ? undefined : () => void toggleFavorite(meal.id)
        }
        onMenuPress={() => handleOpenMenu(meal.id)}
      />
    ),
    [activeFilter, handleOpenMenu, toggleFavorite]
  );

  const handleEndReached = useCallback(() => {
    if (hasMore && !isLoadingMore && !isLoading) {
      inBackground(loadMore(), 'MyMealsModal.loadMore');
    }
  }, [hasMore, isLoadingMore, isLoading, loadMore]);

  const renderEmptyList = () => {
    if (!searchQuery.trim() && activeFilter === 'all') {
      return (
        <View className="py-12">
          <EmptyStateCard
            icon={Utensils}
            title={t('meals.noMealsYet')}
            description={t('meals.createFirstMeal')}
            buttonLabel={t('meals.newMeal')}
            onButtonPress={() => setAddMealModalVisible(true)}
          />
        </View>
      );
    }

    return (
      <View className="items-center justify-center py-12">
        <Text
          className="mb-2 font-bold"
          style={{
            color: theme.colors.text.primary,
            fontSize: theme.typography.fontSize.xl,
          }}
        >
          {getEmptyStateTitle()}
        </Text>
        <Text
          className="text-center font-medium"
          style={{
            color: theme.colors.text.tertiary,
            fontSize: theme.typography.fontSize.sm,
          }}
        >
          {getEmptyStateMessage()}
        </Text>
        {searchQuery.trim() && activeFilter === 'all' ? (
          <View className="mt-6 w-full">
            <ListAddButton
              label={t('foodSearch.createNamed', { name: searchQuery.trim() })}
              onPress={() => {
                setCreateMealName(searchQuery.trim());
                setCreateMealModalVisible(true);
              }}
            />
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('meals.title')}
      scrollable={false}
      showConfetti={showConfetti}
      closable={!isGeneratingMealAI}
      headerRight={
        <HeaderCreateButton
          label={t('meals.newMeal')}
          onPress={() => setAddMealModalVisible(true)}
        />
      }
    >
      <View className="flex-1">
        <View className="px-4 pb-4 pt-6">
          <TextInput
            label=""
            value={searchQuery}
            onChangeText={handleSearchChange}
            placeholder={t('meals.searchPlaceholder')}
            editable={!isGeneratingMealAI}
            icon={<Search size={theme.iconSize.md} color={theme.colors.text.secondary} />}
          />
        </View>

        <View className="mb-6">
          <FilterTabs
            tabs={FILTER_TABS}
            activeTab={activeFilter}
            onTabChange={isGeneratingMealAI ? () => {} : setActiveFilter}
            scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.xl }}
          />
        </View>

        <FlatList
          className="flex-1"
          data={showLoading ? EMPTY_MEALS : filteredMeals}
          keyExtractor={mealKeyExtractor}
          renderItem={renderMeal}
          ItemSeparatorComponent={MealSeparator}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.5}
          contentContainerStyle={{ paddingHorizontal: theme.spacing.padding.xl }}
          ListEmptyComponent={
            showLoading ? (
              <View className="items-center justify-center py-12">
                <ActivityIndicator size="large" color={theme.colors.accent.primary} />
                <Text
                  className="mt-4 font-medium"
                  style={{
                    color: theme.colors.text.tertiary,
                    fontSize: theme.typography.fontSize.sm,
                  }}
                >
                  {isGeneratingMealAI ? generatingText : t('meals.loadingMeals')}
                </Text>
              </View>
            ) : (
              renderEmptyList()
            )
          }
          ListFooterComponent={
            showLoading || filteredMeals.length === 0 ? (
              <View />
            ) : (
              <View className="items-center pt-4">
                {isLoadingMore ? <ActivityIndicator color={theme.colors.accent.primary} /> : null}
                <View style={{ height: theme.size['120'] }} />
              </View>
            )
          }
        />

        <NestedModalScope closer={nested}>
          {addMealModalVisible ? (
            <AddMealModal
              visible={addMealModalVisible}
              onClose={() => setAddMealModalVisible(false)}
              onCreateMeal={handleCreateMeal}
              onDynamicMealCreator={handleDynamicMealCreator}
              onGenerateMealAI={handleGenerateMealAI}
              onImportFromPhone={hasCamera ? handleImportFromPhone : undefined}
              isAiEnabled={isAiConfigured}
            />
          ) : null}
          {generateMealContextVisible ? (
            <AINutritionTrackingContextModal
              visible={generateMealContextVisible}
              onClose={() => setGenerateMealContextVisible(false)}
              onApply={handleGenerateMealAIWithContext}
              title={t('meals.generateAI.title')}
              describeLabel={t(
                generateDraft.photos.length > 0
                  ? 'food.mealPhotos.descriptionLabel'
                  : 'meals.generateAI.describeLabel'
              )}
              placeholder={t(
                generateDraft.photos.length > 0
                  ? 'food.mealPhotos.descriptionPlaceholder'
                  : 'meals.generateAI.placeholder'
              )}
              applyLabel={t('meals.generateAI.applyLabel')}
              resetKey={generateResetKey}
              notice={
                savedGeneration.restored ? (
                  <DraftRestoredNotice onStartOver={handleStartOverGeneration} />
                ) : null
              }
              initialDescription={generateDraft.description}
              initialTags={generateDraft.tags}
              onDraftChange={({ description, tags }) =>
                setGenerateDraft((draft) => ({ ...draft, description, tags }))
              }
              attachments={
                isAiMealPhotoEnabled ? (
                  <MealPhotoAttachments
                    photos={generateDraft.photos}
                    onAdd={(uri, limit) => {
                      const kept = keptPhoto('generatedMeal', uri);
                      setGenerateDraft((draft) =>
                        mealPhotoDraftReducer(draft, { type: 'addPhoto', uri: kept, limit })
                      );
                    }}
                    onRemove={(index) =>
                      setGenerateDraft((draft) =>
                        mealPhotoDraftReducer(draft, { type: 'removePhoto', index })
                      )
                    }
                  />
                ) : undefined
              }
            />
          ) : null}
          {dynamicMealCreatorVisible ? (
            <DynamicMealCreatorModal
              visible={dynamicMealCreatorVisible}
              onClose={() => setDynamicMealCreatorVisible(false)}
              onFirstMealCreated={() => triggerConfetti(ConfettiActivity.FIRST_MEAL_CREATED)}
              onSaved={() => {
                inBackground(refresh(), 'MyMealsModal.refresh');
                setDynamicMealCreatorVisible(false);
              }}
            />
          ) : null}
          {createMealModalVisible || !!editMealId ? (
            <CreateMealModal
              visible={createMealModalVisible || !!editMealId}
              meal={editMealId ? mealsMap.get(editMealId) : undefined}
              initialName={createMealName}
              onClose={() => {
                setCreateMealModalVisible(false);
                setEditMealId(null);
                setCreateMealName(undefined);
              }}
              onSave={() => {
                inBackground(refresh(), 'MyMealsModal.refresh');
              }}
            />
          ) : null}
          {menuMealId ? (
            <BottomPopUpMenu
              visible={!!menuMealId}
              onClose={() => setMenuMealId(null)}
              title={t('food.meals.manageMealData.mealOptions')}
              items={[
                {
                  icon: Utensils,
                  iconColor: theme.colors.text.onAccent,
                  title: t('food.actions.track'),
                  description: t('meals.logMeal'),
                  onPress: () => handleTrackMeal(menuMealId),
                },
                {
                  icon: Pencil,
                  iconColor: theme.colors.text.primary,
                  title: t('food.meals.manageMealData.editMeal'),
                  description: t('food.meals.manageMealData.editMealDesc'),
                  onPress: () => handleEditMeal(menuMealId),
                },
                {
                  icon: Share2,
                  iconColor: theme.colors.text.primary,
                  title: t('food.meals.manageMealData.shareMealAsRecipe'),
                  description: t('food.meals.manageMealData.shareMealAsRecipeDesc'),
                  onPress: () => {
                    void handleShareMealAsRecipe(menuMealId);
                  },
                },
                {
                  icon: QrCode,
                  iconColor: theme.colors.accent.primary,
                  title: t('food.meals.manageMealData.sendToPhone'),
                  description: t('food.meals.manageMealData.sendToPhoneDesc'),
                  onPress: () => handleSendMealToPhone(menuMealId),
                },
                activeFilter === 'archived'
                  ? {
                      icon: ArchiveRestore,
                      iconColor: theme.colors.text.primary,
                      title: t('meals.unarchive'),
                      description: t('meals.unarchiveDescription'),
                      onPress: () => {
                        void handleUnarchiveMeal(menuMealId);
                      },
                    }
                  : {
                      icon: Archive,
                      iconColor: theme.colors.text.primary,
                      title: t('meals.archive'),
                      description: t('meals.archiveDescription'),
                      onPress: () => {
                        void handleArchiveMeal(menuMealId);
                      },
                    },
                {
                  icon: Trash2,
                  iconColor: theme.colors.status.error,
                  title: t('food.meals.manageMealData.deleteMeal'),
                  description: t('food.meals.manageMealData.deleteMealDesc'),
                  titleColor: theme.colors.status.error,
                  onPress: () => handleDeleteMeal(menuMealId),
                },
              ]}
            />
          ) : null}
          {sendMealId ? (
            <ShareOpticalSendModal
              onClose={() => setSendMealId(null)}
              target={{
                hasImage: Boolean(mealsMap.get(sendMealId)?.imageUrl),
                kind: 'meal',
                mealId: sendMealId,
              }}
              visible={true}
            />
          ) : null}
          {importVisible ? (
            <OpticalReceiveModal
              accept="share"
              onClose={() => setImportVisible(false)}
              onShareImported={() => void refresh()}
              visible={importVisible}
            />
          ) : null}
          {logMealModalVisible && selectedMealForLogging ? (
            <FoodMealTrackingDetailsModal
              visible={logMealModalVisible}
              meal={selectedMealForLogging}
              onClose={() => {
                setLogMealModalVisible(false);
                setSelectedMealForLogging(null);
              }}
              onLogMeal={handleLogMeal}
              onNutritionLogTracked={() => triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG)}
              isAiEnabled={isAiConfigured}
              initialMealType={initialMealType}
            />
          ) : null}
          <ConfirmationModal
            visible={!!deleteMealId}
            onClose={() => setDeleteMealId(null)}
            onConfirm={handleConfirmDelete}
            title={t('food.meals.manageMealData.deleteMeal')}
            message={t('food.meals.manageMealData.deleteMealWarning')}
            confirmLabel={t('common.delete')}
            variant="destructive"
            isLoading={isDeleting}
          />
        </NestedModalScope>
      </View>
    </FullScreenModal>
  );
}
