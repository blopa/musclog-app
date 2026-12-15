import { Q } from '@nozbe/watermelondb';
import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import type { TFunction } from 'i18next';
import { Inbox, SearchX } from 'lucide-react-native';
import { type ComponentProps, type ComponentType, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { LoadableContent } from '@/components/LoadableContent';
import { Button } from '@/components/theme/Button';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { HeaderCreateButton } from '@/components/theme/HeaderCreateButton';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { TextInput } from '@/components/theme/TextInput';
import { database } from '@/database';
import { ChatService } from '@/database/services/ChatService';
import { ExerciseService } from '@/database/services/ExerciseService';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { FoodService } from '@/database/services/FoodService';
import { MealService } from '@/database/services/MealService';
import { NutritionCheckinService } from '@/database/services/NutritionCheckinService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { type DataLogFilterState, EMPTY_FILTERS, isFiltered } from '@/utils/dataLogFilters';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { isPlated } from '@/utils/skin';

import { ConfirmationModal } from './ConfirmationModal';
import CreateCustomFoodModal from './CreateCustomFoodModal';
import CreateExerciseModal from './CreateExerciseModal';
import { CreateFoodPortionModal } from './CreateFoodPortionModal';
import { CreateMealModal } from './CreateMealModal';
import CreateWorkoutModal from './CreateWorkoutModal';
import { DataLogFilterButton, DataLogFilterChips } from './DataLogFilterChips';
import { DataLogFilterSheet } from './DataLogFilterSheet';
import { DataLogItemCard, DataLogItemCardSkeleton } from './DataLogItemCard';
import { getDataLogModalTranslations } from './dataLogModalCopy';
import { FullScreenModal } from './FullScreenModal';
import { GenericEditModal } from './GenericEditModal';
import {
  createRecord,
  getCreateFields,
  getCreateInitialValues,
  getEditFields,
} from './GenericEditModal/entityEditConfig';
import { useEditRecord } from './GenericEditModal/useEditRecord';
import PastWorkoutDetailModal from './PastWorkoutDetailModal';

export type DataLogModalVariant =
  | 'meal'
  | 'nutrition_log'
  | 'food'
  | 'foodPortion'
  | 'exercise'
  | 'workoutLog'
  | 'workoutTemplate'
  | 'userMetric'
  | 'nutritionGoal'
  | 'nutritionCheckin'
  | 'chatMessage';

export function getEmptyStateIconName(
  variant: DataLogModalVariant
): ComponentProps<typeof MaterialIcons>['name'] {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (variant) {
    case 'exercise':
    case 'workoutLog':
    case 'workoutTemplate':
      return 'fitness-center';
    case 'userMetric':
      return 'monitor-weight';
    case 'foodPortion':
      return 'scale';
    case 'nutritionGoal':
      return 'flag';
    case 'nutritionCheckin':
      return 'event-note';
    case 'chatMessage':
      return 'chat';
    default:
      return 'restaurant-menu';
  }
}

function getCreateModalTitle(variant: DataLogModalVariant, t: TFunction): string {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (variant) {
    case 'chatMessage':
      return t('coach.chatMessages.createMessage');
    case 'userMetric':
      return t('bodyMetrics.addEntry.title');
    case 'nutritionGoal':
      return t('goalsManagement.newGoal');
    case 'nutritionCheckin':
      return t('goalsManagement.createCheckin');
    default:
      return t('common.createNew');
  }
}

export type DataLogDisplayItem = {
  id: string;
  name: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  isFavorite?: boolean;
  muscleGroup?: string;
  equipmentType?: string;
  source?: string;
  isCompleted?: boolean;
  totalVolume?: number;
  description?: string;
  metricValue?: number;
  metricUnit?: string;
  portionGramWeight?: number;
  goalCalories?: number;
  goalEatingPhase?: string;
  goalTargetWeight?: number | null;
  isDynamic?: boolean;
  checkinTargetWeight?: number | null;
  checkinTargetBodyFat?: number | null;
  status?: string;
  chatMessageText?: string;
};

export type DataLogModalData = {
  dayGroups: { date: string; dateTimestamp: number; items: DataLogDisplayItem[] }[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  searchesLoadedRowsOnly?: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
};

type ItemIconProps = { size: number; color: string };

const EditIcon: ComponentType<ItemIconProps> = (props) => <MaterialIcons name="edit" {...props} />;
const DuplicateIcon: ComponentType<ItemIconProps> = (props) => (
  <MaterialIcons name="content-copy" {...props} />
);
const RegenerateIcon: ComponentType<ItemIconProps> = (props) => (
  <MaterialIcons name="refresh" {...props} />
);
const DeleteIcon: ComponentType<ItemIconProps> = (props) => (
  <MaterialIcons name="delete" {...props} />
);
const FavoriteStarIcon: ComponentType<ItemIconProps> = (props) => (
  <MaterialIcons name="star" {...props} />
);
const FavoriteStarBorderIcon: ComponentType<ItemIconProps> = (props) => (
  <MaterialIcons name="star-border" {...props} />
);

export type DataLogFiltering = {
  value: DataLogFilterState;
  onChange: (filters: DataLogFilterState) => void;
};

type DataLogModalProps = {
  visible: boolean;
  onClose: () => void;
  variant: DataLogModalVariant;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  filtering?: DataLogFiltering;
} & DataLogModalData;

function NoResults({ onClearFilters }: { onClearFilters?: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (onClearFilters) {
    return (
      <EmptyStateCard
        icon={SearchX}
        title={t('common.dataLogFilters.noResults.title')}
        description={t('common.dataLogFilters.noResults.description')}
        buttonLabel={t('common.dataLogFilters.clearFilters')}
        onButtonPress={onClearFilters}
      />
    );
  }

  return (
    <View className="items-center justify-center py-12">
      <MaterialIcons name="search-off" size={48} color={theme.colors.text.tertiary} />
      <Text className="mt-3 text-center text-base font-medium text-text-secondary">
        {t('common.dataLogFilters.noResults.title')}
      </Text>
    </View>
  );
}

export function DataLogModal({
  visible,
  onClose,
  variant,
  searchQuery,
  onSearchQueryChange,
  filtering,
  dayGroups: typedDayGroups,
  isLoading,
  isLoadingMore,
  hasMore,
  searchesLoadedRowsOnly = false,
  loadMore,
  refresh,
}: DataLogModalProps) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const { t } = useTranslation();
  const { isAiConfigured, units } = useSettings();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { formatMass } = useFoodMass();
  const [selectedItem, setSelectedItem] = useState<DataLogDisplayItem | null>(null);
  const [showMenu, setShowMenu] = useSubModalVisibility(visible);
  const [deleteModalVisible, setDeleteModalVisible] = useSubModalVisibility(visible);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [editModalVisible, setEditModalVisible] = useSubModalVisibility(visible);
  const [editRecordId, setEditRecordId] = useState<string | null>(null);
  const [pastWorkoutDetailVisible, setPastWorkoutDetailVisible] = useSubModalVisibility(visible);
  const [pastWorkoutDetailId, setPastWorkoutDetailId] = useState<string | null>(null);
  const [dependencyWarning, setDependencyWarning] = useState<string | null>(null);
  const [isRegenerating, setIsRegenerating] = useState(false);

  const [createMealModalVisible, setCreateMealModalVisible] = useSubModalVisibility(visible);
  const [createFoodModalVisible, setCreateFoodModalVisible] = useSubModalVisibility(visible);
  const [createExerciseModalVisible, setCreateExerciseModalVisible] =
    useSubModalVisibility(visible);
  const [createFoodPortionModalVisible, setCreateFoodPortionModalVisible] =
    useSubModalVisibility(visible);
  const [createWorkoutModalVisible, setCreateWorkoutModalVisible] = useSubModalVisibility(visible);
  const [createGenericModalVisible, setCreateGenericModalVisible] = useSubModalVisibility(visible);
  const [filterSheetVisible, setFilterSheetVisible] = useSubModalVisibility(visible);

  const translations = getDataLogModalTranslations(variant, t, {
    units,
    formatEnergyWithUnit,
    formatMass,
  });

  const {
    initialValues: editInitialValues,
    isLoading: isLoadingEdit,
    error: editError,
    save: saveEdit,
  } = useEditRecord(variant, editRecordId, editModalVisible);

  const editFields = getEditFields(variant, units);

  const handleCloseEditModal = () => {
    setEditModalVisible(false);
    setEditRecordId(null);
  };

  const handleSaveEdit = async (values: any) => {
    await saveEdit(values);
    await refresh();
  };

  const checkMealDependencies = async (mealId: string): Promise<string | null> => {
    try {
      const mealFoods = await database
        .get('meal_foods')
        .query(Q.where('meal_id', mealId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      if (mealFoods.length > 0) {
        return t('food.meals.manageMealData.deleteMealWarning', {
          count: mealFoods.length,
        });
      }

      return null;
    } catch (error) {
      console.error('Error checking meal dependencies:', error);
      return null;
    }
  };

  const checkFoodDependencies = async (foodId: string): Promise<string | null> => {
    try {
      const mealFoods = await database
        .get('meal_foods')
        .query(Q.where('food_id', foodId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      const nutritionLogs = await database
        .get('nutrition_logs')
        .query(Q.where('food_id', foodId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      if (mealFoods.length > 0 || nutritionLogs.length > 0) {
        const parts = [];
        if (mealFoods.length > 0) {
          parts.push(
            t('food.manageFoodLibrary.usedInMeals', {
              count: mealFoods.length,
            })
          );
        }

        if (nutritionLogs.length > 0) {
          parts.push(
            t('food.manageFoodLibrary.usedInLogs', {
              count: nutritionLogs.length,
            })
          );
        }

        return t('food.manageFoodLibrary.deleteFoodWarning', {
          usage: parts.join(', '),
        });
      }

      return null;
    } catch (error) {
      console.error('Error checking food dependencies:', error);
      return null;
    }
  };

  const checkFoodPortionDependencies = async (portionId: string): Promise<string | null> => {
    try {
      const foodFoodPortions = await database
        .get('food_food_portions')
        .query(Q.where('food_portion_id', portionId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      const mealFoods = await database
        .get('meal_foods')
        .query(Q.where('portion_id', portionId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      const mealFoodPortions = await database
        .get('meal_food_portions')
        .query(Q.where('food_portion_id', portionId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      const nutritionLogs = await database
        .get('nutrition_logs')
        .query(Q.where('portion_id', portionId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      if (
        foodFoodPortions.length > 0 ||
        mealFoods.length > 0 ||
        mealFoodPortions.length > 0 ||
        nutritionLogs.length > 0
      ) {
        const parts = [];
        if (foodFoodPortions.length > 0) {
          parts.push(
            t('food.managePortionData.usedInFoods', {
              count: foodFoodPortions.length,
            })
          );
        }

        if (mealFoods.length > 0 || mealFoodPortions.length > 0) {
          parts.push(
            t('food.managePortionData.usedInMeals', {
              count: mealFoods.length + mealFoodPortions.length,
            })
          );
        }

        if (nutritionLogs.length > 0) {
          parts.push(
            t('food.managePortionData.usedInLogs', {
              count: nutritionLogs.length,
            })
          );
        }

        return t('food.managePortionData.deletePortionWarning', {
          usage: parts.join(', '),
        });
      }

      return null;
    } catch (error) {
      console.error('Error checking food portion dependencies:', error);
      return null;
    }
  };

  const checkExerciseDependencies = async (exerciseId: string): Promise<string | null> => {
    try {
      const templateExercises = await database
        .get('workout_template_exercises')
        .query(Q.where('exercise_id', exerciseId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      const templateExerciseIds = templateExercises.map((te) => te.id);
      const templateSets =
        templateExerciseIds.length > 0
          ? await database
              .get('workout_template_sets')
              .query(
                Q.where('template_exercise_id', Q.oneOf(templateExerciseIds)),
                Q.where('deleted_at', Q.eq(null))
              )
              .fetch()
          : [];

      const logExercises = await database
        .get('workout_log_exercises')
        .query(Q.where('exercise_id', exerciseId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      const logExerciseIds = logExercises.map((le) => le.id);
      const logSets =
        logExerciseIds.length > 0
          ? await database
              .get('workout_log_sets')
              .query(
                Q.where('log_exercise_id', Q.oneOf(logExerciseIds)),
                Q.where('deleted_at', Q.eq(null))
              )
              .fetch()
          : [];

      if (templateSets.length > 0 || logSets.length > 0) {
        const parts = [];
        if (templateSets.length > 0) {
          parts.push(
            t('exercises.manageExerciseData.usedInTemplates', {
              count: templateSets.length,
            })
          );
        }

        if (logSets.length > 0) {
          parts.push(
            t('exercises.manageExerciseData.usedInLogs', {
              count: logSets.length,
            })
          );
        }

        return t('exercises.manageExerciseData.deleteExerciseWarning', {
          usage: parts.join(', '),
        });
      }

      return null;
    } catch (error) {
      console.error('Error checking exercise dependencies:', error);
      return null;
    }
  };

  const checkWorkoutTemplateDependencies = async (templateId: string): Promise<string | null> => {
    try {
      const schedules = await database
        .get('schedules')
        .query(Q.where('template_id', templateId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      if (schedules.length > 0) {
        return t('workouts.manageWorkoutTemplateData.deleteTemplateWarning', {
          count: schedules.length,
        });
      }

      return null;
    } catch (error) {
      console.error('Error checking workout template dependencies:', error);
      return null;
    }
  };

  const checkWorkoutLogDependencies = async (logId: string): Promise<string | null> => {
    try {
      return t('workoutLog.manageWorkoutLogData.deleteLogWarning');
    } catch (error) {
      console.error('Error checking workout log dependencies:', error);
      return null;
    }
  };

  const checkNutritionGoalDependencies = async (goalId: string): Promise<string | null> => {
    try {
      return t('goalsManagement.manageGoalData.deleteGoalWarning');
    } catch (error) {
      console.error('Error checking nutrition goal dependencies:', error);
      return null;
    }
  };

  const handleItemPress = (item: DataLogDisplayItem) => {
    if (isDuplicating) {
      return;
    }

    setSelectedItem(item);
    setShowMenu(true);
  };

  const handleToggleFavorite = async () => {
    if (!selectedItem) {
      return;
    }

    setShowMenu(false);

    try {
      if (variant === 'meal') {
        await MealService.toggleMealFavorite(selectedItem.id);
      } else if (variant === 'food') {
        await FoodService.toggleFavorite(selectedItem.id);
      }

      await refresh();
    } catch (error) {
      handleError(error, 'DataLogModal.handleToggleFavorite', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  const handleEdit = () => {
    if (!selectedItem) {
      return;
    }

    setShowMenu(false);

    if (variant === 'workoutLog') {
      setPastWorkoutDetailId(selectedItem.id);
      setPastWorkoutDetailVisible(true);
      return;
    }

    setEditRecordId(selectedItem.id);
    setEditModalVisible(true);
  };

  const handleRegenerateCheckins = async () => {
    if (!selectedItem) {
      return;
    }

    setIsRegenerating(true);

    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    setTimeout(async () => {
      try {
        await NutritionGoalService.regenerateCheckins(selectedItem.id);
      } catch (error) {
        handleError(error, 'DataLogModal.handleRegenerateCheckins', {
          snackbarMessage: t('common.error'),
        });
      } finally {
        setIsRegenerating(false);
      }
    }, 100);
  };

  const handleDuplicate = async () => {
    if (!selectedItem) {
      return;
    }

    setShowMenu(false);
    setIsDuplicating(true);

    try {
      // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
      switch (variant) {
        case 'meal':
          await MealService.duplicateMeal(selectedItem.id);
          break;
        case 'food':
          await FoodService.duplicateFood(selectedItem.id);
          break;
        case 'foodPortion':
          await FoodPortionService.duplicatePortion(selectedItem.id);
          break;
        case 'exercise':
          await ExerciseService.duplicateExercise(selectedItem.id);
          break;
        case 'workoutTemplate':
          await WorkoutTemplateService.duplicateTemplate(selectedItem.id);
          break;
        case 'workoutLog':
          await WorkoutService.duplicateWorkoutLog(selectedItem.id);
          break;
        case 'nutrition_log':
          await NutritionService.duplicateNutritionLog(selectedItem.id);
          break;
        case 'userMetric':
        case 'nutritionGoal':
        case 'chatMessage':
          break;
      }

      await refresh();
    } catch (error) {
      handleError(error, 'DataLogModal.handleDuplicate', {
        snackbarMessage: t('common.duplicateFailed'),
      });
    } finally {
      setIsDuplicating(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedItem) {
      return;
    }

    setShowMenu(false);

    let warning: string | null = null;
    // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
    switch (variant) {
      case 'meal':
        warning = await checkMealDependencies(selectedItem.id);
        break;
      case 'food':
        warning = await checkFoodDependencies(selectedItem.id);
        break;
      case 'foodPortion':
        warning = await checkFoodPortionDependencies(selectedItem.id);
        break;
      case 'exercise':
        warning = await checkExerciseDependencies(selectedItem.id);
        break;
      case 'workoutTemplate':
        warning = await checkWorkoutTemplateDependencies(selectedItem.id);
        break;
      case 'workoutLog':
        warning = await checkWorkoutLogDependencies(selectedItem.id);
        break;
      case 'nutritionGoal':
        warning = await checkNutritionGoalDependencies(selectedItem.id);
        break;
    }

    setDependencyWarning(warning);
    setDeleteModalVisible(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem) {
      return;
    }

    setIsDeleting(true);

    try {
      switch (variant) {
        case 'meal':
          await MealService.deleteMeal(selectedItem.id);
          break;
        case 'food':
          await FoodService.deleteFood(selectedItem.id);
          break;
        case 'foodPortion':
          await FoodPortionService.deleteFoodPortion(selectedItem.id);
          break;
        case 'exercise':
          await ExerciseService.deleteExercise(selectedItem.id);
          break;
        case 'workoutTemplate':
          await WorkoutTemplateService.deleteTemplate(selectedItem.id);
          break;
        case 'workoutLog':
          await WorkoutService.deleteWorkoutLog(selectedItem.id);
          break;
        case 'nutrition_log':
          await NutritionService.deleteNutritionLog(selectedItem.id);
          break;
        case 'userMetric':
          await UserMetricService.deleteMetric(selectedItem.id);
          break;
        case 'nutritionGoal':
          await NutritionGoalService.deleteGoal(selectedItem.id);
          break;
        case 'nutritionCheckin':
          await NutritionCheckinService.delete(selectedItem.id);
          break;
        case 'chatMessage':
          await ChatService.deleteMessage(selectedItem.id);
          break;
      }

      await refresh();
      setDeleteModalVisible(false);
    } catch (error) {
      handleError(error, 'DataLogModal.handleDelete', {
        snackbarMessage: t('common.deleteFailed'),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const getMenuItems = (): BottomPopUpMenuItem[] => {
    if (!selectedItem) {
      return [];
    }

    const menuItems: BottomPopUpMenuItem[] = [];

    if (variant === 'meal' || variant === 'food') {
      menuItems.push({
        icon: selectedItem.isFavorite ? FavoriteStarIcon : FavoriteStarBorderIcon,
        iconColor: theme.colors.text.primary,
        title: selectedItem.isFavorite
          ? translations.favoriteRemoveTitle
          : translations.favoriteAddTitle,
        description: selectedItem.isFavorite
          ? translations.favoriteRemoveDesc
          : translations.favoriteAddDesc,
        // eslint-disable-next-line @typescript-eslint/no-misused-promises
        onPress: handleToggleFavorite,
      });
    }

    const editSupportedVariants: DataLogModalVariant[] = [
      'meal',
      'exercise',
      'foodPortion',
      'userMetric',
      'workoutTemplate',
      'food',
      'nutrition_log',
      'nutritionGoal',
      'nutritionCheckin',
      'chatMessage',
      'workoutLog',
    ];

    if (editSupportedVariants.includes(variant)) {
      menuItems.push({
        icon: EditIcon,
        iconColor: theme.colors.text.primary,
        title: translations.editTitle,
        description: translations.editDesc,
        onPress: handleEdit,
      });
    }

    if (variant === 'nutritionGoal') {
      menuItems.push({
        icon: RegenerateIcon,
        iconColor: theme.colors.text.primary,
        title: t('goalsManagement.manageGoalData.regenerateCheckins'),
        description: t('goalsManagement.manageGoalData.regenerateCheckinsDesc'),
        // eslint-disable-next-line @typescript-eslint/no-misused-promises
        onPress: handleRegenerateCheckins,
        keepOpenOnPress: true,
      });
    }

    const duplicateSupportedVariants: DataLogModalVariant[] = [
      'meal',
      'food',
      'foodPortion',
      'exercise',
      'workoutTemplate',
      'nutrition_log',
    ];

    if (duplicateSupportedVariants.includes(variant)) {
      menuItems.push({
        icon: DuplicateIcon,
        iconColor: theme.colors.text.primary,
        title: translations.duplicateTitle,
        description: translations.duplicateDesc,
        // eslint-disable-next-line @typescript-eslint/no-misused-promises
        onPress: handleDuplicate,
      });
    }

    const isAppExercise = variant === 'exercise' && selectedItem.source === 'app';
    if (!isAppExercise) {
      menuItems.push({
        icon: DeleteIcon,
        iconColor: theme.colors.status.error50,
        title: translations.deleteTitle,
        description: translations.deleteDesc,
        // eslint-disable-next-line @typescript-eslint/no-misused-promises
        onPress: handleDelete,
      });
    }

    return menuItems;
  };

  const renderItem = (item: DataLogDisplayItem, index: number) => (
    <DataLogItemCard
      key={item.id}
      index={index}
      name={item.name}
      subtitle={
        translations.formatItemSubtitle
          ? translations.formatItemSubtitle(item)
          : translations.formatCaloriesMacros({
              calories: formatEnergyWithUnit(item.calories ?? 0),
              protein: Number((item.protein ?? 0).toFixed(1)),
              carbs: Number((item.carbs ?? 0).toFixed(1)),
              fat: Number((item.fat ?? 0).toFixed(1)),
            })
      }
      icon={item.icon}
      iconColor={item.iconColor}
      iconBgColor={item.iconBgColor}
      isFavorite={Boolean((variant === 'meal' || variant === 'food') && item.isFavorite)}
      onPress={() => handleItemPress(item)}
    />
  );

  const getCreateAction = (): { title: string; onPress: () => void } | null => {
    switch (variant) {
      case 'meal':
        return {
          title: t('food.createMeal.title'),
          onPress: () => setCreateMealModalVisible(true),
        };
      case 'food':
        return {
          title: t('food.createFood.title'),
          onPress: () => setCreateFoodModalVisible(true),
        };
      case 'foodPortion':
        return {
          title: t('food.createPortion.title'),
          onPress: () => setCreateFoodPortionModalVisible(true),
        };
      case 'exercise':
        return {
          title: t('exercises.createExercise.title'),
          onPress: () => setCreateExerciseModalVisible(true),
        };
      case 'workoutTemplate':
        return {
          title: t('workouts.createTemplate.title'),
          onPress: () => setCreateWorkoutModalVisible(true),
        };
      case 'userMetric':
        return {
          title: t('bodyMetrics.addEntry.title'),
          onPress: () => setCreateGenericModalVisible(true),
        };
      case 'nutritionGoal':
        return {
          title: t('goalsManagement.newGoal'),
          onPress: () => setCreateGenericModalVisible(true),
        };
      case 'nutritionCheckin':
        return {
          title: t('goalsManagement.createCheckin'),
          onPress: () => setCreateGenericModalVisible(true),
        };
      case 'chatMessage':
        return {
          title: t('coach.chatMessages.createMessage'),
          onPress: () => setCreateGenericModalVisible(true),
        };
      case 'nutrition_log':
      case 'workoutLog':
      default:
        return null;
    }
  };

  const createAction = getCreateAction();

  const hasActiveFilters = filtering ? isFiltered(filtering.value) : false;
  const searching = searchQuery.trim().length > 0;

  const loadingLabel = isLoadingMore ? t('common.loading') : t('bodyMetrics.history.loadMore');

  let emptyState: ReactNode;
  if (hasActiveFilters || searching) {
    emptyState = (
      <NoResults
        onClearFilters={
          filtering && hasActiveFilters
            ? () => filtering.onChange(EMPTY_FILTERS[filtering.value.variant])
            : undefined
        }
      />
    );
  } else if (createAction) {
    emptyState = (
      <EmptyStateCard
        icon={Inbox}
        title={translations.noItemsText}
        description={translations.noItemsDesc}
        buttonLabel={createAction.title}
        onButtonPress={createAction.onPress}
      />
    );
  } else {
    emptyState = (
      <View
        className="items-center justify-center py-12"
        style={{ backgroundColor: theme.colors.background.card }}
      >
        <MaterialIcons
          name={getEmptyStateIconName(variant)}
          size={48}
          color={theme.colors.text.tertiary}
        />
        <Text
          className="mt-3 text-center text-base font-medium"
          style={{ color: theme.colors.text.secondary }}
        >
          {translations.noItemsText}
        </Text>
        <Text className="mt-1 text-center text-sm" style={{ color: theme.colors.text.tertiary }}>
          {translations.noItemsDesc}
        </Text>
      </View>
    );
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={translations.title}
      headerRight={
        createAction ? (
          <HeaderCreateButton label={createAction.title} onPress={createAction.onPress} />
        ) : undefined
      }
      scrollable={false}
    >
      <KeyboardAwareScrollView className="flex-1" bottomOffset={16}>
        <View className="mt-6 flex flex-col gap-3 px-4">
          <View className="flex-row items-end gap-2">
            <View className="relative flex-1">
              <TextInput
                label=""
                value={searchQuery}
                onChangeText={onSearchQueryChange}
                placeholder={translations.searchPlaceholder}
                icon={<MaterialIcons name="search" size={20} color={theme.colors.text.tertiary} />}
              />
            </View>
            {filtering ? (
              <DataLogFilterButton
                filters={filtering.value}
                onPress={() => setFilterSheetVisible(true)}
              />
            ) : null}
          </View>
          {filtering ? (
            <DataLogFilterChips filters={filtering.value} onChange={filtering.onChange} />
          ) : null}
          {searching && hasMore && searchesLoadedRowsOnly ? (
            <Text className="text-xs text-text-tertiary">
              {t('common.dataLogFilters.searchLoadedOnly')}
            </Text>
          ) : null}

          <View className="mt-6 flex flex-col gap-3">
            <LoadableContent
              isLoading={isLoading}
              loading={
                <View className="flex flex-col gap-4">
                  <SkeletonLoader width={80} height={16} className="mb-2" />
                  {[1, 2, 3].map((i) => (
                    <DataLogItemCardSkeleton key={i} />
                  ))}
                </View>
              }
              content={typedDayGroups.length > 0 ? typedDayGroups : null}
              empty={emptyState}
            >
              {(dayGroups) =>
                dayGroups.map((dayData) => (
                  <View
                    key={`${dayData.date}-${dayData.dateTimestamp}`}
                    className="flex flex-col gap-2"
                  >
                    <View>
                      <Text className="text-sm font-semibold text-text-secondary">
                        {dayData.date}
                      </Text>
                    </View>
                    <View className={`flex flex-col ${plated ? 'gap-3' : 'gap-2'}`}>
                      {dayData.items.map(renderItem)}
                    </View>
                  </View>
                ))
              }
            </LoadableContent>

            {!isLoading && hasMore ? (
              <View className="py-4">
                <Button
                  label={loadingLabel}
                  variant="outline"
                  size="sm"
                  width="full"
                  disabled={isLoadingMore}
                  loading={isLoadingMore}
                  onPress={loadMore}
                />
              </View>
            ) : null}
          </View>

          {!isLoading && typedDayGroups.length > 0 && !hasMore ? (
            <View className="mt-12 flex flex-col items-center justify-center opacity-40">
              <MaterialIcons name="history" size={48} color={theme.colors.text.tertiary} />
              <Text className="mt-2 text-sm font-medium text-text-tertiary">
                {translations.endOfHistoryText}
              </Text>
            </View>
          ) : null}
        </View>
      </KeyboardAwareScrollView>

      {filtering ? (
        <DataLogFilterSheet
          visible={filterSheetVisible}
          onClose={() => setFilterSheetVisible(false)}
          filters={filtering.value}
          onApply={filtering.onChange}
        />
      ) : null}
      <BottomPopUpMenu
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        title={translations.menuTitle}
        items={getMenuItems()}
        isLoading={isRegenerating}
        loadingTitle={t('common.processing')}
      />
      <ConfirmationModal
        visible={deleteModalVisible}
        onClose={() => {
          setDeleteModalVisible(false);
          setDependencyWarning(null);
        }}
        onConfirm={handleConfirmDelete}
        title={translations.deleteTitle}
        message={t('common.deleteConfirmMessage', { name: selectedItem?.name || '' })}
        confirmLabel={t('common.delete')}
        variant="destructive"
        isLoading={isDeleting}
        warning={dependencyWarning}
      />
      <GenericEditModal
        visible={editModalVisible}
        onClose={handleCloseEditModal}
        title={translations.editTitle}
        fields={editFields}
        initialValues={editInitialValues}
        onSave={handleSaveEdit}
        isLoading={isLoadingEdit}
        loadError={editError ?? undefined}
        hint={variant === 'chatMessage' ? t('ai.disclaimer.editHint') : undefined}
      />
      {pastWorkoutDetailId ? (
        <PastWorkoutDetailModal
          visible={pastWorkoutDetailVisible}
          onClose={() => {
            setPastWorkoutDetailVisible(false);
            setPastWorkoutDetailId(null);
            inBackground(refresh(), 'DataLogModal.refresh');
          }}
          workoutId={pastWorkoutDetailId}
        />
      ) : null}
      {createMealModalVisible ? (
        <CreateMealModal
          visible={createMealModalVisible}
          onClose={() => setCreateMealModalVisible(false)}
          onSave={() => {
            inBackground(refresh(), 'DataLogModal.refresh');
            setCreateMealModalVisible(false);
          }}
        />
      ) : null}
      {createFoodModalVisible ? (
        <CreateCustomFoodModal
          visible={createFoodModalVisible}
          trackFoodAfterSave={true}
          onClose={() => {
            inBackground(refresh(), 'DataLogModal.refresh');
            setCreateFoodModalVisible(false);
          }}
          isAiEnabled={isAiConfigured}
        />
      ) : null}
      {createExerciseModalVisible ? (
        <CreateExerciseModal
          visible={createExerciseModalVisible}
          onClose={() => setCreateExerciseModalVisible(false)}
        />
      ) : null}
      {createFoodPortionModalVisible ? (
        <CreateFoodPortionModal
          visible={createFoodPortionModalVisible}
          onClose={() => setCreateFoodPortionModalVisible(false)}
          onCreatePortion={() => {
            inBackground(refresh(), 'DataLogModal.refresh');
            setCreateFoodPortionModalVisible(false);
          }}
        />
      ) : null}
      {createWorkoutModalVisible ? (
        <CreateWorkoutModal
          visible={createWorkoutModalVisible}
          onClose={() => setCreateWorkoutModalVisible(false)}
        />
      ) : null}
      {createGenericModalVisible ? (
        <GenericEditModal
          visible={createGenericModalVisible}
          onClose={() => setCreateGenericModalVisible(false)}
          title={getCreateModalTitle(variant, t)}
          fields={getCreateFields(variant, units)}
          initialValues={getCreateInitialValues(variant, units)}
          hint={variant === 'chatMessage' ? t('ai.disclaimer.editHint') : undefined}
          onSave={async (values) => {
            await createRecord(variant, values, { units });
            await refresh();
          }}
        />
      ) : null}
    </FullScreenModal>
  );
}
