import { differenceInCalendarDays } from 'date-fns';
import { HeaderCreateButton } from 'platework/src/components/HeaderCreateButton';
import { ScrollableChipRow } from 'platework/src/components/ScrollableChipRow';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { isPlated } from 'platework/src/theme/skin';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import NutritionGoal from '@/database/models/NutritionGoal';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useDefaultNutritionGoals } from '@/hooks/useDefaultNutritionGoals';
import { useNutritionGoalHistory } from '@/hooks/useNutritionGoalHistory';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { localDayStartMs } from '@/utils/calendarDate';
import {
  resolveDynamicGoalPreview,
  resolveGoalTrajectoryCalories,
} from '@/utils/dynamicNutritionTarget';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { handleError } from '@/utils/handleError';
import {
  calculateMacros,
  eatingPhaseToWeightGoal,
  fiberFromCalories,
} from '@/utils/nutritionCalculator';
import { nutritionGoalsToInput, nutritionGoalToInitialValues } from '@/utils/nutritionGoals';
import { showSnackbar } from '@/utils/snackbarService';

import { ConfirmationModal } from './ConfirmationModal';
import ExerciseGoalCreationModal from './ExerciseGoalCreationModal';
import { FitnessGoalsTabContent } from './FitnessGoalsTabContent';
import { FullScreenModal } from './FullScreenModal';
import { GoalCreationMethodModal } from './GoalCreationMethodModal';
import { GoalWizardModal } from './GoalWizardModal';
import {
  NutritionGoals,
  NutritionGoalsInitialValues,
  NutritionGoalsModal,
} from './NutritionGoalsModal';
import { NutritionGoalsTabContent } from './NutritionGoalsTabContent';

interface GoalsManagementModalProps {
  visible: boolean;
  onClose: () => void;
  tab: 'nutrition' | 'fitness';
}

export default function GoalsManagementModal({ visible, onClose, tab }: GoalsManagementModalProps) {
  const { t } = useTranslation();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const { disableMinimumCalories, useBfForCalculations } = useSettings();
  const theme = useTheme();
  const [activeTab, setActiveTab] = useKeyedState<'nutrition' | 'fitness'>(
    (previous) => {
      if (previous === undefined) {
        return 'nutrition';
      }

      if (visible && tab) {
        return tab;
      }

      return previous.value;
    },
    [visible ? tab : null]
  );
  const [creationMethodModalVisible, setCreationMethodModalVisible] =
    useSubModalVisibility(visible);
  const [wizardModalVisible, setWizardModalVisible] = useSubModalVisibility(visible);
  const [nutritionGoalsModalVisible, setNutritionGoalsModalVisible] =
    useSubModalVisibility(visible);
  const [exerciseGoalCreationModalVisible, setExerciseGoalCreationModalVisible] =
    useSubModalVisibility(visible);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedGoal, setSelectedGoal] = useSubModalState<NutritionGoal | null>(visible, null);
  const [confirmDeleteVisible, setConfirmDeleteVisible] = useSubModalVisibility(visible);
  const [goalToDelete, setGoalToDelete] = useState<NutritionGoal | null>(null);
  const [isDeletingGoal, setIsDeletingGoal] = useState(false);
  const [isSavingExerciseGoal, setIsSavingExerciseGoal] = useState(false);
  const isSavingExerciseGoalRef = useRef(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [pendingWizardPrefill, setPendingWizardPrefill] = useState<Partial<NutritionGoals> | null>(
    null
  );

  const refreshNutritionRef = useRef<(() => Promise<void>) | undefined>(undefined);

  const { current: currentNutritionGoal } = useNutritionGoalHistory({ visible });

  const currentGoalsData = useMemo<NutritionGoalsInitialValues | undefined>(() => {
    if (!currentNutritionGoal) {
      return undefined;
    }

    return nutritionGoalToInitialValues(currentNutritionGoal);
  }, [currentNutritionGoal]);

  const defaultEatingPhase =
    pendingWizardPrefill?.eatingPhase ?? currentGoalsData?.eatingPhase ?? 'maintain';
  const {
    defaults: computedDefaults,
    planData,
    needsBodyData,
  } = useDefaultNutritionGoals(defaultEatingPhase);

  const handleNewGoal = () => {
    if (activeTab === 'nutrition') {
      setSelectedGoal(null);
      setIsEditing(false);
      setCreationMethodModalVisible(true);
    } else {
      setExerciseGoalCreationModalVisible(true);
    }
  };

  const handleSelectManualCreation = () => {
    setCreationMethodModalVisible(false);
    setNutritionGoalsModalVisible(true);
  };

  const handleSelectAutoCalculate = () => {
    setCreationMethodModalVisible(false);
    setSelectedGoal(null);
    setIsEditing(false);
    setPendingWizardPrefill(computedDefaults);
    setNutritionGoalsModalVisible(true);
  };

  const handleSelectGuidedCreation = () => {
    setCreationMethodModalVisible(false);
    setWizardModalVisible(true);
  };

  const handleWizardComplete = (prefill: Partial<NutritionGoals>) => {
    setWizardModalVisible(false);
    setSelectedGoal(null);
    setIsEditing(false);
    setPendingWizardPrefill(prefill);
    setNutritionGoalsModalVisible(true);
  };

  const handleEditGoal = (goal: NutritionGoal) => {
    setSelectedGoal(goal);
    setIsEditing(true);
    setNutritionGoalsModalVisible(true);
  };

  const handleDeleteGoal = (goal: NutritionGoal) => {
    setGoalToDelete(goal);
    setConfirmDeleteVisible(true);
  };

  const handleRegenerateCheckins = async (goal: NutritionGoal) => {
    setIsRegenerating(true);
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    setTimeout(async () => {
      try {
        await NutritionGoalService.regenerateCheckins(goal.id);
      } catch (error) {
        handleError(error, 'GoalsManagementModal.handleRegenerateCheckins', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
      } finally {
        setIsRegenerating(false);
      }
    }, 100);
  };

  const handleConfirmDelete = async () => {
    if (!goalToDelete) {
      return;
    }

    setIsDeletingGoal(true);
    await flushLoadingPaint();
    try {
      await NutritionGoalService.deleteGoal(goalToDelete.id);
      if (refreshNutritionRef.current) {
        await refreshNutritionRef.current();
      }
    } catch (error) {
      handleError(error, 'GoalsManagementModal.handleConfirmDelete', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setIsDeletingGoal(false);
      setGoalToDelete(null);
    }
  };

  const handleCloseNutritionGoalsModal = () => {
    setNutritionGoalsModalVisible(false);
    setPendingWizardPrefill(null);
  };

  const handleSaveNutritionGoals = async (nutritionGoals: NutritionGoals) => {
    let input = nutritionGoalsToInput(nutritionGoals);

    try {
      if (input.isDynamic && input.targetWeight != null && input.targetDate != null) {
        const resolved = await resolveDynamicGoalPreview(
          {
            eatingPhase: input.eatingPhase,
            targetWeight: input.targetWeight,
            targetDate: input.targetDate,
          },
          new Date()
        );

        if (resolved) {
          input = {
            ...input,
            totalCalories: resolved.totalCalories,
            protein: resolved.protein,
            carbs: resolved.carbs,
            fats: resolved.fats,
            fiber: resolved.fiber,
          };
        }
      }

      if (isEditing && selectedGoal) {
        await NutritionGoalService.updateGoal(selectedGoal.id, input, true);
      } else {
        const startDate = nutritionGoals.goalStartDate;
        const todayStartMs = localDayStartMs(new Date());

        let savedGoalId: string;
        if (startDate != null && startDate < todayStartMs) {
          savedGoalId = (await NutritionGoalService.addGoalAtDate(input, startDate)).id;
        } else {
          savedGoalId = (await NutritionGoalService.saveGoals(input)).id;
        }

        await NutritionGoalService.regenerateCheckins(savedGoalId);
      }

      if (refreshNutritionRef.current) {
        await refreshNutritionRef.current();
      }

      setNutritionGoalsModalVisible(false);
      setPendingWizardPrefill(null);
      triggerConfetti(ConfettiActivity.FIRST_MANUAL_NUTRITION_GOAL, 350);
    } catch (error) {
      handleError(error, 'GoalsManagementModal.handleSaveNutritionGoals', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  const handleSaveExerciseGoal = async (data: any) => {
    if (isSavingExerciseGoalRef.current) {
      return;
    }

    isSavingExerciseGoalRef.current = true;
    setIsSavingExerciseGoal(true);
    try {
      await ExerciseGoalService.saveGoal(data);
      setExerciseGoalCreationModalVisible(false);
      triggerConfetti(ConfettiActivity.FIRST_FITNESS_GOAL, 350);
    } catch (error) {
      console.error('Error saving exercise goal:', error);
      showSnackbar('error', t('errors.somethingWentWrong'));
    } finally {
      isSavingExerciseGoalRef.current = false;
      setIsSavingExerciseGoal(false);
    }
  };

  const editModalInitialGoals = useMemo(() => {
    if (isEditing && selectedGoal) {
      return nutritionGoalToInitialValues(selectedGoal);
    }

    if (pendingWizardPrefill) {
      const base = { ...computedDefaults, ...pendingWizardPrefill };
      const { targetWeight, targetDate, eatingPhase } = pendingWizardPrefill;
      if (
        targetWeight != null &&
        targetDate != null &&
        eatingPhase != null &&
        eatingPhase !== 'maintain' &&
        planData != null &&
        planData.tdee > 0
      ) {
        const daysToGoal = differenceInCalendarDays(new Date(targetDate), new Date());
        const weightDeltaKg = targetWeight - planData.currentWeightKg;

        if (daysToGoal > 0 && Math.abs(weightDeltaKg) >= 0.1) {
          const dateAwareCalories = resolveGoalTrajectoryCalories({
            tdee: planData.tdee,
            bmr: planData.bmr,
            eatingPhase,
            currentWeightKg: planData.currentWeightKg,
            targetWeightKg: targetWeight,
            remainingDays: daysToGoal,
            gender: planData.gender,
            liftingExperience: planData.liftingExperience,
            bodyFatPercent: useBfForCalculations ? planData.bodyFatPercent : undefined,
            disableMinimumCalories,
          });

          const macros = calculateMacros(dateAwareCalories, planData.fitnessGoal, {
            weightKg: planData.currentWeightKg,
            bodyFatPercent: useBfForCalculations ? planData.bodyFatPercent : undefined,
            heightCm: planData.heightCm,
            goalWeightKg: targetWeight,
            weightGoal: eatingPhaseToWeightGoal(eatingPhase),
          });
          return {
            ...base,
            totalCalories: dateAwareCalories,
            protein: macros.protein,
            carbs: macros.carbs,
            fats: macros.fats,
            fiber: fiberFromCalories(dateAwareCalories),
          } as NutritionGoalsInitialValues;
        }
      }

      return base;
    }

    return currentGoalsData ?? computedDefaults;
  }, [
    disableMinimumCalories,
    useBfForCalculations,
    isEditing,
    selectedGoal,
    pendingWizardPrefill,
    currentGoalsData,
    computedDefaults,
    planData,
  ]);

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('goalsManagement.title')}
      headerRight={
        <HeaderCreateButton label={t('goalsManagement.newGoal')} onPress={handleNewGoal} />
      }
      scrollable={false}
      showConfetti={showConfetti}
    >
      {isPlated(theme.skin) ? (
        <ScrollableChipRow
          tabs={[
            { id: 'nutrition', label: t('goalsManagement.nutritionAndBodyTab') },
            { id: 'fitness', label: t('goalsManagement.fitnessAndExerciseTab') },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          containerClassName="py-2"
          inset="base"
        />
      ) : (
        <View className="flex-row flex-wrap gap-x-6 border-b border-border-light px-4">
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'nutrition' }}
            onPress={() => setActiveTab('nutrition')}
            className={`py-4 ${activeTab === 'nutrition' ? 'border-b-2 border-accent-primary' : ''}`}
          >
            <Text
              className={`text-sm font-semibold ${activeTab === 'nutrition' ? 'text-accent-primary' : 'text-text-tertiary'}`}
            >
              {t('goalsManagement.nutritionAndBodyTab')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'fitness' }}
            onPress={() => setActiveTab('fitness')}
            className={`py-4 ${activeTab === 'fitness' ? 'border-b-2 border-accent-primary' : ''}`}
          >
            <Text
              className={`text-sm font-semibold ${activeTab === 'fitness' ? 'text-accent-primary' : 'text-text-tertiary'}`}
            >
              {t('goalsManagement.fitnessAndExerciseTab')}
            </Text>
          </Pressable>
        </View>
      )}

      {activeTab === 'nutrition' ? (
        <NutritionGoalsTabContent
          visible={visible ? activeTab === 'nutrition' : false}
          onEditGoal={handleEditGoal}
          onCreateGoal={handleNewGoal}
          onDeleteGoal={handleDeleteGoal}
          onRegenerateCheckins={handleRegenerateCheckins}
          isRegenerating={isRegenerating}
          refreshRef={refreshNutritionRef}
        />
      ) : (
        <FitnessGoalsTabContent
          visible={visible ? activeTab === 'fitness' : false}
          onNewGoal={handleNewGoal}
        />
      )}

      <GoalCreationMethodModal
        visible={creationMethodModalVisible}
        onClose={() => setCreationMethodModalVisible(false)}
        onSelectManual={handleSelectManualCreation}
        onSelectGuided={handleSelectGuidedCreation}
        onSelectAutoCalculate={handleSelectAutoCalculate}
        needsBodyData={needsBodyData}
      />

      <GoalWizardModal
        visible={wizardModalVisible}
        onClose={() => setWizardModalVisible(false)}
        onComplete={handleWizardComplete}
      />

      <NutritionGoalsModal
        visible={nutritionGoalsModalVisible}
        onClose={handleCloseNutritionGoalsModal}
        onSave={handleSaveNutritionGoals}
        initialGoals={editModalInitialGoals}
        isEditing={isEditing}
        hideEatingPhase={!!pendingWizardPrefill}
      />

      <ExerciseGoalCreationModal
        visible={exerciseGoalCreationModalVisible}
        onClose={() => setExerciseGoalCreationModalVisible(false)}
        onSave={handleSaveExerciseGoal}
        isSaving={isSavingExerciseGoal}
      />

      <ConfirmationModal
        visible={confirmDeleteVisible}
        onClose={() => {
          setConfirmDeleteVisible(false);
          setGoalToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title={t('goalsManagement.deleteGoal')}
        message={t('goalsManagement.deleteGoalMessage')}
        confirmLabel={t('common.delete')}
        variant="destructive"
        isLoading={isDeletingGoal}
      />
    </FullScreenModal>
  );
}
