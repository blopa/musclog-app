import {
  Archive,
  ArchiveRestore,
  Bookmark,
  BookmarkMinus,
  Box,
  CookingPot,
  Pencil,
  QrCode,
  Search,
  Share2,
  Trash2,
  Utensils,
} from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useHasCamera } from '@/components/CameraView';
import { MealItemCard } from '@/components/cards/MealItemCard';
import { DraftRestoredNotice } from '@/components/DraftRestoredNotice';
import { FilterTabs } from '@/components/FilterTabs';
import { MealPhotoAttachments } from '@/components/nutrition/MealPhotoAttachments';
import { MealPrepNavigationRow } from '@/components/nutrition/mealPrep/MealPrepNavigation';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { HeaderCreateButton } from '@/components/theme/HeaderCreateButton';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { TextInput } from '@/components/theme/TextInput';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSnackbar } from '@/context/SnackbarContext';
import type { MealType } from '@/database/models';
import Meal from '@/database/models/Meal';
import { resolveMeals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useGenerateMealFromAi } from '@/hooks/useGenerateMealFromAi';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { type MealTagId, useMealCards } from '@/hooks/useMealCards';
import { useMeals, type UseMealsResultBasic } from '@/hooks/useMeals';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useShareLink } from '@/hooks/useShareLink';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { keptPhoto } from '@/utils/drafts/keptPhoto';
import { VOLUME_UNIT_LABEL_KEYS } from '@/utils/foodAmountEntry';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import {
  canGenerateMeal,
  mealPhotoDraftReducer,
  MIN_MEAL_DESCRIPTION_LENGTH,
} from '@/utils/mealPhotoDraft';
import { formatRecipeLines } from '@/utils/recipeShareText';
import { runWithUndo } from '@/utils/undoSnackbar';

import { AddMealModal } from './AddMealModal';
import { AINutritionTrackingContextModal } from './AINutritionTrackingContextModal';
import { ConfirmationModal } from './ConfirmationModal';
import { CreateMealModal } from './CreateMealModal';
import DynamicMealCreatorModal from './DynamicMealCreatorModal';
import { FoodMealTrackingDetailsModal } from './FoodMealTrackingDetailsModal';
import { FullScreenModal } from './FullScreenModal';
import { GeneratedMealModal } from './GeneratedMealModal';
import { MealPrepModal, type PrepEntry } from './MealPrepModal';
import { OpticalReceiveModal } from './OpticalReceiveModal';
import { ShareOpticalSendModal } from './ShareOpticalSendModal';

type MyMealsModalProps = {
  visible: boolean;
  onClose: () => void;
  initialMealType?: MealType;
  onPrepDiaryChanged?: () => void;
};

const EMPTY_MEALS: never[] = [];
function MealSeparator() {
  return <View className="h-3" />;
}

export default function MyMealsModal({
  visible,
  onClose,
  initialMealType,
  onPrepDiaryChanged,
}: MyMealsModalProps) {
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
  const [sendMealId, setSendMealId] = useSubModalState<string | null>(visible, null);
  const [importVisible, setImportVisible] = useSubModalVisibility(visible);
  const [prepEntry, setPrepEntry] = useSubModalState<{ entry?: PrepEntry } | null>(visible, null);
  const hasCamera = useHasCamera();

  const { meals, isLoading, hasMore, loadMore, refresh } = useMeals({
    mode: 'list',
    initialLimit: 10,
    batchSize: 10,
    getAll: false,
    sortBy: 'name',
    sortOrder: 'asc',
    scope: activeFilter === 'archived' ? 'archived' : 'active',
    visible,
  }) as UseMealsResultBasic;

  const { mealCardsData, isTransforming } = useMealCards(meals, isLoading);
  const generation = useGenerateMealFromAi({
    visible,
    refresh,
    closeAddMealSheet: () => setAddMealModalVisible(false),
  });
  useKeepScreenAwake('my-meals-ai-generation', visible && generation.isGenerating);

  const mealsMap = useMemo(() => {
    const map = new Map<string, Meal>();
    meals.forEach((meal) => {
      map.set(meal.id, meal);
    });
    return map;
  }, [meals]);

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

  const showLoading = isLoading || (isTransforming && mealCardsData.length === 0);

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
    ({ item: meal, index }: { item: (typeof filteredMeals)[number]; index: number }) => (
      <MealItemCard
        index={index}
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

  const handleToggleFavoriteFromMenu = (mealId: string) => {
    setMenuMealId(null);
    void toggleFavorite(mealId);
  };

  const isMenuMealFavorite = menuMealId ? !!mealsMap.get(menuMealId)?.isFavorite : false;

  const handleEndReached = useCallback(() => {
    if (hasMore && !isLoading) {
      inBackground(loadMore(), 'MyMealsModal.loadMore');
    }
  }, [hasMore, isLoading, loadMore]);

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
      headerRight={
        <HeaderCreateButton
          label={t('meals.newMeal')}
          onPress={() => setAddMealModalVisible(true)}
        />
      }
    >
      <View className="flex-1">
        <View className="gap-4 px-4 pb-4 pt-6">
          <MealPrepNavigationRow
            icon={CookingPot}
            title={t('meals.prep.planningTitle', { defaultValue: 'Meal planning' })}
            description={t('meals.prep.planningDescription', {
              defaultValue: 'Plan meals, shop, and track cooked portions.',
            })}
            onPress={() => setPrepEntry({})}
          />
          <TextInput
            label=""
            value={searchQuery}
            onChangeText={handleSearchChange}
            placeholder={t('meals.searchPlaceholder')}
            icon={<Search size={theme.iconSize.md} color={theme.colors.text.secondary} />}
          />
        </View>

        <View className="mb-6">
          <FilterTabs
            tabs={FILTER_TABS}
            activeTab={activeFilter}
            onTabChange={setActiveFilter}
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
                  {t('meals.loadingMeals')}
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
              onGenerateMealAI={generation.openContext}
              onImportFromPhone={hasCamera ? handleImportFromPhone : undefined}
              isAiEnabled={isAiConfigured}
            />
          ) : null}
          {generation.contextVisible ? (
            <AINutritionTrackingContextModal
              visible={generation.contextVisible}
              onClose={generation.closeContext}
              onApply={generation.applyContext}
              title={t('meals.generateAI.title')}
              describeLabel={t(
                generation.draft.photos.length > 0
                  ? 'food.mealPhotos.descriptionLabel'
                  : 'meals.generateAI.describeLabel'
              )}
              placeholder={t(
                generation.draft.photos.length > 0
                  ? 'food.mealPhotos.descriptionPlaceholder'
                  : 'meals.generateAI.placeholder'
              )}
              applyLabel={t('meals.generateAI.applyLabel')}
              requirement={
                canGenerateMeal(
                  generation.draft.description,
                  isAiMealPhotoEnabled ? generation.draft.photos.length : 0
                )
                  ? undefined
                  : t(
                      isAiMealPhotoEnabled
                        ? 'meals.generateAI.requirementWithPhotos'
                        : 'meals.generateAI.requirement',
                      { count: MIN_MEAL_DESCRIPTION_LENGTH }
                    )
              }
              notice={
                generation.restored ? (
                  <DraftRestoredNotice onStartOver={generation.startOver} />
                ) : null
              }
              value={generation.draft}
              onChange={(value) =>
                generation.setDraft((draft) => ({
                  ...draft,
                  description: value.description,
                  tags: value.tags,
                }))
              }
              attachments={
                isAiMealPhotoEnabled ? (
                  <MealPhotoAttachments
                    photos={generation.draft.photos}
                    onAdd={(uri, limit) => {
                      const kept = keptPhoto('generatedMeal', uri);
                      generation.setDraft((draft) =>
                        mealPhotoDraftReducer(draft, { type: 'addPhoto', uri: kept, limit })
                      );
                    }}
                    onRemove={(index) =>
                      generation.setDraft((draft) =>
                        mealPhotoDraftReducer(draft, { type: 'removePhoto', index })
                      )
                    }
                  />
                ) : undefined
              }
            />
          ) : null}
          {generation.session ? (
            <GeneratedMealModal
              session={generation.session}
              isSaving={generation.isSaving}
              onCancel={generation.cancel}
              onRegenerate={() => void generation.regenerate()}
              onChange={generation.updateReview}
              onSave={generation.save}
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
                ...(activeFilter === 'archived'
                  ? []
                  : [
                      {
                        icon: Box,
                        iconColor: theme.colors.text.primary,
                        title: t('meals.prep.trackBatch', { defaultValue: 'Track a batch' }),
                        description: t('meals.prep.trackBatchDesc', {
                          defaultValue: 'Record several portions you already cooked.',
                        }),
                        onPress: () => {
                          const recipe = mealsMap.get(menuMealId);
                          if (!recipe) return;
                          setMenuMealId(null);
                          setPrepEntry({ entry: { kind: 'batch', recipe } });
                        },
                      },
                      {
                        icon: CookingPot,
                        iconColor: theme.colors.text.primary,
                        title: t('meals.prep.planCook', { defaultValue: 'Plan to cook' }),
                        description: t('meals.prep.planCookDesc', {
                          defaultValue:
                            'Schedule a cook and add its ingredients to your shopping list.',
                        }),
                        onPress: () => {
                          const recipe = mealsMap.get(menuMealId);
                          if (!recipe) return;
                          setMenuMealId(null);
                          setPrepEntry({ entry: { kind: 'cook', recipe } });
                        },
                      },
                      {
                        icon: isMenuMealFavorite ? BookmarkMinus : Bookmark,
                        iconColor: theme.colors.text.primary,
                        title: t(
                          isMenuMealFavorite
                            ? 'food.meals.manageMealData.removeFromFavorites'
                            : 'food.meals.manageMealData.addToFavorites'
                        ),
                        description: t(
                          isMenuMealFavorite
                            ? 'food.meals.manageMealData.removeFromFavoritesDesc'
                            : 'food.meals.manageMealData.addToFavoritesDesc'
                        ),
                        onPress: () => handleToggleFavoriteFromMenu(menuMealId),
                      },
                    ]),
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
          {prepEntry ? (
            <MealPrepModal
              onClose={() => {
                setPrepEntry(null);
                void refresh();
              }}
              initialEntry={prepEntry.entry}
              initialTab={prepEntry.entry ? undefined : 'hub'}
              initialMealType={initialMealType}
              onDiaryChanged={onPrepDiaryChanged}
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
