import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useHasCamera } from '@/components/CameraView';
import { DailySummaryBottomMenu } from '@/components/DailySummaryBottomMenu';
import { type HomeRecentFoodEntry } from '@/components/home/HomeRecentFoods';
import { AddFoodModal } from '@/components/modals/AddFoodModal';
import CreateCustomFoodModal from '@/components/modals/CreateCustomFoodModal';
import { FoodMealDetailsModal } from '@/components/modals/FoodMealDetailsModal';
import { FoodSearchModal } from '@/components/modals/FoodSearchModal';
import GoalsManagementModal from '@/components/modals/GoalsManagementModal';
import { LogCardioModal } from '@/components/modals/LogCardioModal';
import MyMealsModal from '@/components/modals/MyMealsModal';
import { type NutritionGoals, NutritionGoalsModal } from '@/components/modals/NutritionGoalsModal';
import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';
import PastWorkoutsHistoryModal from '@/components/modals/PastWorkoutsHistoryModal';
import { AddFoodSheetModals } from '@/components/nutrition/AddFoodSheetModals';
import { type NutritionGoalsInitialValues } from '@/components/NutritionGoalsBody';
import { useAppLock } from '@/context/AppLockContext';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSmartCamera } from '@/context/SmartCameraContext';
import { type MealType } from '@/database/models';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { useAddFoodSheet } from '@/hooks/useAddFoodSheet';
import { type DailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useSettings } from '@/hooks/useSettings';
import { handleError } from '@/utils/handleError';
import { nutritionGoalsToInput, nutritionGoalToInitialValues } from '@/utils/nutritionGoals';

type FoodSearchTab = 'all' | 'myFoods' | 'openfood' | 'usda' | 'meals';

type GoalsManagementTab = 'fitness' | 'nutrition';

type SelectedLogEntry = {
  log: HomeRecentFoodEntry['log'];
  food: HomeRecentFoodEntry['food'];
  nutrients: HomeRecentFoodEntry['nutrients'];
  gramWeight: number;
  displayName: string;
  mealType: MealType;
};

type UseHomeModalsInput = {
  currentNutritionGoal: DailyNutritionSummary['nutritionGoal'];
  nutritionGoalsDefaults: NutritionGoalsInitialValues;
  triggerConfetti: (activity: ConfettiActivity) => void;
  onFoodLogged: () => void;
};

export function useHomeModals({
  currentNutritionGoal,
  nutritionGoalsDefaults,
  triggerConfetti,
  onFoodLogged,
}: UseHomeModalsInput) {
  const { t } = useTranslation();
  const { openCamera: openSmartCamera } = useSmartCamera();
  const { isLocked, unlock } = useAppLock();
  const [isWorkoutHistoryVisible, setIsWorkoutHistoryVisible] = useState(false);
  const [isAddFoodVisible, setIsAddFoodVisible] = useState(false);
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | undefined>(undefined);
  const [isNutritionGoalsVisible, setIsNutritionGoalsVisible] = useState(false);
  const [isEditCurrentGoalVisible, setIsEditCurrentGoalVisible] = useState(false);
  const [isFoodSearchVisible, setIsFoodSearchVisible] = useState(false);
  const [foodSearchInitialTab, setFoodSearchInitialTab] = useState<FoodSearchTab>('all');
  const [isCreateCustomFoodVisible, setIsCreateCustomFoodVisible] = useState(false);
  const [createFoodName, setCreateFoodName] = useState<string>();
  const [isMyMealsVisible, setIsMyMealsVisible] = useState(false);
  const [isLogCardioVisible, setIsLogCardioVisible] = useState(false);
  const [isDailySummaryMenuVisible, setIsDailySummaryMenuVisible] = useState(false);
  const [isGoalsManagementVisible, setIsGoalsManagementVisible] = useState(false);
  const [goalsManagementTab, setGoalsManagementTab] = useState<GoalsManagementTab>('nutrition');
  const [selectedMealType, setSelectedMealType] = useState<MealType | undefined>(undefined);
  const [addFoodMealType, setAddFoodMealType] = useState<MealType | undefined>(undefined);
  const [selectedLogEntry, setSelectedLogEntry] = useState<SelectedLogEntry | null>(null);

  const requireUnlocked = useCallback(
    (area: 'nutrition' | 'workout', action: () => void) => {
      if (!isLocked(area)) {
        action();
        return;
      }

      void unlock().then((ok) => {
        if (ok) {
          action();
        }
      });
    },
    [isLocked, unlock]
  );

  const openCamera = useCallback(
    (options: Parameters<typeof openSmartCamera>[0]) => {
      requireUnlocked('nutrition', () => openSmartCamera(options));
    },
    [openSmartCamera, requireUnlocked]
  );

  const reopenAddFood = useCallback(
    (mealType: MealType) => {
      if (isLocked('nutrition')) {
        return;
      }

      setAddFoodMealType(mealType);
      setIsAddFoodVisible(true);
    },
    [isLocked]
  );
  const addFoodSheet = useAddFoodSheet(isAddFoodVisible, reopenAddFood);

  const openAddFood = useCallback(() => {
    requireUnlocked('nutrition', () => {
      setAddFoodMealType(undefined);
      setIsAddFoodVisible(true);
    });
  }, [requireUnlocked]);

  const closeFoodSearch = useCallback(() => {
    setIsFoodSearchVisible(false);
    addFoodSheet.returnToSheet();
  }, [addFoodSheet]);

  const closeCreateCustomFood = useCallback(() => {
    setIsCreateCustomFoodVisible(false);
    addFoodSheet.returnToSheet();
  }, [addFoodSheet]);

  const openFoodSearch = useCallback(
    (mealType: MealType, tab: FoodSearchTab) => {
      requireUnlocked('nutrition', () => {
        setSelectedMealType(mealType);
        setFoodSearchInitialTab(tab);
        setIsFoodSearchVisible(true);
      });
    },
    [requireUnlocked]
  );

  const openCreateCustomFood = useCallback(
    (mealType: MealType) => {
      requireUnlocked('nutrition', () => {
        setSelectedMealType(mealType);
        setCreateFoodName(undefined);
        setIsCreateCustomFoodVisible(true);
      });
    },
    [requireUnlocked]
  );

  const saveNutritionGoals = useCallback(
    async (goals: NutritionGoals) => {
      try {
        const savedGoal = await NutritionGoalService.saveGoals(nutritionGoalsToInput(goals));
        await NutritionGoalService.regenerateCheckins(savedGoal.id);
        setIsNutritionGoalsVisible(false);
        triggerConfetti(ConfettiActivity.FIRST_MANUAL_NUTRITION_GOAL);
      } catch (error) {
        handleError(error, 'index.saveNutritionGoals', {
          snackbarMessage: t('errors.somethingWentWrong'),
          consoleMessage: 'Failed to save nutrition goals:',
        });
      }
    },
    [t, triggerConfetti]
  );

  const saveCurrentNutritionGoal = useCallback(
    async (goals: NutritionGoals) => {
      if (!currentNutritionGoal) {
        return;
      }

      try {
        await NutritionGoalService.updateGoal(
          currentNutritionGoal.id,
          nutritionGoalsToInput(goals),
          true
        );
        setIsEditCurrentGoalVisible(false);
      } catch (error) {
        handleError(error, 'index.saveCurrentNutritionGoal', {
          snackbarMessage: t('errors.somethingWentWrong'),
          consoleMessage: 'Failed to update current nutrition goal:',
        });
      }
    },
    [currentNutritionGoal, t]
  );

  const openGoalsManagement = useCallback(
    (tab: GoalsManagementTab) => {
      const area = tab === 'fitness' ? 'workout' : 'nutrition';
      requireUnlocked(area, () => {
        setGoalsManagementTab(tab);
        setIsGoalsManagementVisible(true);
      });
    },
    [requireUnlocked]
  );

  const createFromFoodSearch = useCallback((name?: string) => {
    setCreateFoodName(name);
    setIsFoodSearchVisible(false);
    setIsCreateCustomFoodVisible(true);
  }, []);

  const scanFromFoodSearch = useCallback(() => {
    addFoodSheet.stayClosed();
    setIsFoodSearchVisible(false);
    openCamera({ mode: 'barcode-scan', mealType: selectedMealType, showBarcodeTextSearch: true });
  }, [addFoodSheet, openCamera, selectedMealType]);

  return {
    open: {
      addFood: openAddFood,
      myMeals: () => requireUnlocked('nutrition', () => setIsMyMealsVisible(true)),
      logCardio: () => requireUnlocked('workout', () => setIsLogCardioVisible(true)),
      dailySummaryMenu: () =>
        requireUnlocked('nutrition', () => setIsDailySummaryMenuVisible(true)),
      nutritionGoals: () => requireUnlocked('nutrition', () => setIsNutritionGoalsVisible(true)),
      fitnessGoalsManagement: () => openGoalsManagement('fitness'),
      workoutHistory: () => requireUnlocked('workout', () => setIsWorkoutHistoryVisible(true)),
      workout: (id: string) => requireUnlocked('workout', () => setSelectedWorkoutId(id)),
      foodEntry: (entry: HomeRecentFoodEntry) =>
        requireUnlocked('nutrition', () =>
          setSelectedLogEntry({
            log: entry.log,
            food: entry.food,
            nutrients: entry.nutrients,
            gramWeight: entry.gramWeight,
            displayName: entry.displayName,
            mealType: entry.log.type,
          })
        ),
    },
    nutritionGoalsDefaults,
    currentNutritionGoal,
    onFoodLogged,
    triggerConfetti,
    openCamera,
    addFoodSheet,
    isWorkoutHistoryVisible,
    closeWorkoutHistory: () => setIsWorkoutHistoryVisible(false),
    selectedWorkoutId,
    closeWorkout: () => setSelectedWorkoutId(undefined),
    isAddFoodVisible,
    closeAddFood: () => setIsAddFoodVisible(false),
    addFoodMealType,
    openFoodSearch,
    openCreateCustomFood,
    isNutritionGoalsVisible,
    closeNutritionGoals: () => setIsNutritionGoalsVisible(false),
    saveNutritionGoals,
    isEditCurrentGoalVisible,
    openEditCurrentGoal: () =>
      requireUnlocked('nutrition', () => setIsEditCurrentGoalVisible(true)),
    closeEditCurrentGoal: () => setIsEditCurrentGoalVisible(false),
    saveCurrentNutritionGoal,
    isFoodSearchVisible,
    closeFoodSearch,
    foodSearchInitialTab,
    selectedMealType,
    createFromFoodSearch,
    scanFromFoodSearch,
    isCreateCustomFoodVisible,
    closeCreateCustomFood,
    createFoodName,
    isLogCardioVisible,
    closeLogCardio: () => setIsLogCardioVisible(false),
    isMyMealsVisible,
    closeMyMeals: () => setIsMyMealsVisible(false),
    isDailySummaryMenuVisible,
    closeDailySummaryMenu: () => setIsDailySummaryMenuVisible(false),
    isGoalsManagementVisible,
    goalsManagementTab,
    openNutritionGoalsManagement: () => openGoalsManagement('nutrition'),
    closeGoalsManagement: () => setIsGoalsManagementVisible(false),
    selectedLogEntry,
    closeLogEntry: () => setSelectedLogEntry(null),
  };
}

export type HomeModalsController = ReturnType<typeof useHomeModals>;

export function HomeModals({ controller: modals }: { controller: HomeModalsController }) {
  const { isAiConfigured, isAiMealPhotoEnabled } = useSettings();
  const { isLocked } = useAppLock();
  const nutritionLocked = isLocked('nutrition');
  const workoutLocked = isLocked('workout');
  const goalsTabLocked = modals.goalsManagementTab === 'fitness' ? workoutLocked : nutritionLocked;
  const showWorkoutHistory = !workoutLocked && modals.isWorkoutHistoryVisible;
  const showWorkoutDetail = !workoutLocked && !!modals.selectedWorkoutId;
  const showAddFood = !nutritionLocked && modals.isAddFoodVisible;
  const showNutritionGoals = !nutritionLocked && modals.isNutritionGoalsVisible;
  const showEditCurrentGoal = !nutritionLocked && modals.isEditCurrentGoalVisible;
  const showFoodSearch = !nutritionLocked && modals.isFoodSearchVisible;
  const showLogCardio = !workoutLocked && modals.isLogCardioVisible;
  const showMyMeals = !nutritionLocked && modals.isMyMealsVisible;
  const showDailySummaryMenu = !nutritionLocked && modals.isDailySummaryMenuVisible;
  const showGoalsManagement = !goalsTabLocked && modals.isGoalsManagementVisible;
  const showCreateCustomFood = !nutritionLocked && modals.isCreateCustomFoodVisible;
  const showFoodMealDetails = !nutritionLocked && modals.selectedLogEntry !== null;
  const hasCamera = useHasCamera();
  const { addFoodSheet, openCamera } = modals;
  const foodLogCallbacks = {
    onLogged: modals.onFoodLogged,
    onFirstNutritionLog: () => modals.triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG),
  };

  return (
    <>
      <PastWorkoutsHistoryModal visible={showWorkoutHistory} onClose={modals.closeWorkoutHistory} />

      <PastWorkoutDetailModal
        visible={showWorkoutDetail}
        onClose={modals.closeWorkout}
        workoutId={modals.selectedWorkoutId || ''}
      />

      <AddFoodModal
        visible={showAddFood}
        onClose={modals.closeAddFood}
        onAiCameraPress={
          hasCamera && isAiMealPhotoEnabled
            ? (mealType) => openCamera({ mode: 'ai-meal-photo', mealType })
            : undefined
        }
        onScanBarcodePress={
          hasCamera
            ? (mealType) =>
                openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true, mealType })
            : undefined
        }
        preselectedMealType={modals.addFoodMealType}
        onSearchFoodPress={addFoodSheet.withReturn((mealType) =>
          modals.openFoodSearch(mealType, 'all')
        )}
        onCreateCustomFoodPress={addFoodSheet.withReturn(modals.openCreateCustomFood)}
        onTrackCustomMealPress={addFoodSheet.withReturn((mealType) =>
          modals.openFoodSearch(mealType, 'meals')
        )}
        {...addFoodSheet.rows}
        favorites={{
          ...foodLogCallbacks,
          onFavoriteMealPress: addFoodSheet.openFavoriteMeal,
        }}
        isAiEnabled={isAiConfigured}
      />

      {!nutritionLocked ? (
        <AddFoodSheetModals
          sheet={addFoodSheet}
          {...foodLogCallbacks}
          onFirstMealCreated={() => modals.triggerConfetti(ConfettiActivity.FIRST_MEAL_CREATED)}
        />
      ) : null}

      <NutritionGoalsModal
        visible={showNutritionGoals}
        onClose={modals.closeNutritionGoals}
        onSave={modals.saveNutritionGoals}
        initialGoals={modals.nutritionGoalsDefaults}
      />

      <NutritionGoalsModal
        visible={showEditCurrentGoal}
        onClose={modals.closeEditCurrentGoal}
        onSave={modals.saveCurrentNutritionGoal}
        initialGoals={
          modals.currentNutritionGoal
            ? nutritionGoalToInitialValues(modals.currentNutritionGoal)
            : modals.nutritionGoalsDefaults
        }
        isEditing={true}
      />

      <FoodSearchModal
        visible={showFoodSearch}
        onClose={modals.closeFoodSearch}
        mealType={modals.selectedMealType}
        initialTab={modals.foodSearchInitialTab}
        onCreatePress={modals.createFromFoodSearch}
        onBarcodeScanPress={hasCamera ? modals.scanFromFoodSearch : undefined}
        onFoodTracked={addFoodSheet.stayClosed}
        onFirstNutritionLog={() => modals.triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG)}
        isAiEnabled={isAiConfigured}
      />

      {showLogCardio ? <LogCardioModal visible={true} onClose={modals.closeLogCardio} /> : null}

      <MyMealsModal visible={showMyMeals} onClose={modals.closeMyMeals} />

      <DailySummaryBottomMenu
        visible={showDailySummaryMenu}
        onClose={modals.closeDailySummaryMenu}
        onEditCurrentGoalPress={modals.openEditCurrentGoal}
        onGoalsManagementPress={modals.openNutritionGoalsManagement}
        showEditCurrentGoal={modals.currentNutritionGoal != null}
      />

      <GoalsManagementModal
        visible={showGoalsManagement}
        onClose={modals.closeGoalsManagement}
        tab={modals.goalsManagementTab}
      />

      <CreateCustomFoodModal
        visible={showCreateCustomFood}
        trackFoodAfterSave={true}
        onSave={addFoodSheet.stayClosed}
        onClose={modals.closeCreateCustomFood}
        isAiEnabled={isAiConfigured}
        initialName={modals.createFoodName}
        initialMealType={modals.selectedMealType}
      />

      <FoodMealDetailsModal
        visible={showFoodMealDetails}
        onClose={modals.closeLogEntry}
        onSaved={modals.onFoodLogged}
        entry={modals.selectedLogEntry}
      />
    </>
  );
}
