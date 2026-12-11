import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowRight,
  Copy,
  Edit,
  GitMerge,
  Link2,
  Plus,
  QrCode,
  Save,
  Scale,
  Scissors,
  Sparkles,
  Trash2,
  Ungroup,
  UtensilsCrossed,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useHasCamera } from '@/components/CameraView';
import { DailySummaryCard } from '@/components/cards/DailySummaryCard/DailySummaryCard';
import { useCoach } from '@/components/CoachContext';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { DailySummaryBottomMenu } from '@/components/DailySummaryBottomMenu';
import { DateNavigator } from '@/components/DateNavigator';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { AddFoodModal } from '@/components/modals/AddFoodModal';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { CopyDayFromHistoryModal } from '@/components/modals/CopyDayFromHistoryModal';
import CreateCustomFoodModal from '@/components/modals/CreateCustomFoodModal';
import { CreateMealModal } from '@/components/modals/CreateMealModal';
import { ExternalFoodLogModal } from '@/components/modals/ExternalFoodLogModal';
import { FoodMealDetailsModal } from '@/components/modals/FoodMealDetailsModal';
import { FoodMealTrackingDetailsModal } from '@/components/modals/FoodMealTrackingDetailsModal';
import { FoodSearchModal } from '@/components/modals/FoodSearchModal';
import GoalsManagementModal from '@/components/modals/GoalsManagementModal';
import { MealGroupDetailsModal } from '@/components/modals/MealGroupDetailsModal';
import { MealInsightsModal } from '@/components/modals/MealInsightsModal';
import MyMealsModal from '@/components/modals/MyMealsModal';
import { type NutritionGoals, NutritionGoalsModal } from '@/components/modals/NutritionGoalsModal';
import { SavedForLaterModal } from '@/components/modals/SavedForLaterModal';
import { SaveForLaterPortionModal } from '@/components/modals/SaveForLaterPortionModal';
import { ShareLinkImportModal } from '@/components/modals/ShareLinkImportModal';
import {
  ShareOpticalSendModal,
  type ShareSendTarget,
} from '@/components/modals/ShareOpticalSendModal';
import { BulkFoodActions } from '@/components/nutrition/BulkFoodActions';
import { CopyDayPromptCard } from '@/components/nutrition/CopyDayPromptCard';
import { DiaryActionPanels } from '@/components/nutrition/DiaryActionPanels';
import type {
  DiaryActionKind,
  DiaryActionRequest,
  DiaryActionTarget,
} from '@/components/nutrition/diaryActions';
import { FastingDayCard } from '@/components/nutrition/FastingDayCard';
import {
  cardKeysOfMeal,
  diaryGroupKey,
  diaryLogKey,
  resolveDiarySelection,
} from '@/components/nutrition/foodDiarySelection';
import { FoodQuickActions } from '@/components/nutrition/FoodQuickActions';
import {
  mealFoodsFromEntries,
  type MealGroup,
  mealGroupShareTarget,
  type ResolvedLogEntry,
  sumMacros,
} from '@/components/nutrition/foodTypes';
import { MealSectionsList } from '@/components/nutrition/MealSectionsList';
import { useDiaryDelete } from '@/components/nutrition/useDiaryDelete';
import { AnimatedContent } from '@/components/theme/AnimatedContent';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { MenuButton } from '@/components/theme/MenuButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { targetModeSummary } from '@/components/weeklyReview/targetModeLabel';
import { WeeklyReviewCard } from '@/components/WeeklyReviewCard';
import type { CameraMode } from '@/constants/camera';
import { WEEKLY_REVIEW_ROUTE } from '@/constants/weeklyReviewRoute';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSmartCamera } from '@/context/SmartCameraContext';
import { useSnackbar } from '@/context/SnackbarContext';
import Food from '@/database/models/Food';
import { KEEP_MEAL_TYPES } from '@/database/models/mealTypeTarget';
import NutritionLog, { type MealType } from '@/database/models/NutritionLog';
import { loadNutritionDayStatuses } from '@/database/nutritionDayStatusRange';
import { MealService } from '@/database/services/MealService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { SavedForLaterService } from '@/database/services/SavedForLaterService';
import { SettingsService } from '@/database/services/SettingsService';
import { nutritionDayShareKey } from '@/database/share/buildNutritionDayShare';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useCurrentNutritionGoal } from '@/hooks/useCurrentNutritionGoal';
import { useDailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useDiaryVoiceActions } from '@/hooks/useDiaryVoiceActions';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFastingDay } from '@/hooks/useFastingDay';
import { useFoodDiarySelection } from '@/hooks/useFoodDiarySelection';
import { useFoodItemUi } from '@/hooks/useFoodItemUi';
import { useFoodScreenModals } from '@/hooks/useFoodScreenModals';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useMealGroupUi } from '@/hooks/useMealGroupUi';
import { useMealUi } from '@/hooks/useMealUi';
import { useIncomingOpenLink } from '@/hooks/useOpenLinkHandler';
import { useSettings } from '@/hooks/useSettings';
import { useShareLink } from '@/hooks/useShareLink';
import { useTheme } from '@/hooks/useTheme';
import { useWeeklyReviewStatus } from '@/hooks/useWeeklyReviewStatus';
import AiService from '@/services/AiService';
import { isCoachReplyBusy } from '@/services/coachReplyStore';
import { startCoachReply } from '@/services/coachReplyStream';
import {
  calendarDateFromRecordDay,
  followTodayAfterRollover,
  formatLocalCalendarDayIso,
  formatLocalCalendarDayNumericIntl,
  localCalendarDayFromParam,
  localDayStartMs,
} from '@/utils/calendarDate';
import { digestibleCarbs } from '@/utils/carbsConvention';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { getSimpleServingDisplay } from '@/utils/foodDisplay';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { nutritionGoalsToInput, nutritionGoalToInitialValues } from '@/utils/nutritionGoals';
import { portionIncreaseSubject } from '@/utils/portionIncrease';

function mealHasUngroupedDuplicateFoods(mealFoods: { log: NutritionLog }[]): boolean {
  const ungroupedFoods = mealFoods.filter((entry) => !entry.log.groupId);

  const groupedByFood = new Map<string, typeof ungroupedFoods>();
  for (const entry of ungroupedFoods) {
    if (!entry.log.foodId) {
      continue;
    }

    const existing = groupedByFood.get(entry.log.foodId) || [];
    existing.push(entry);
    groupedByFood.set(entry.log.foodId, existing);
  }

  return [...groupedByFood.values()].some((g) => g.length > 1);
}

export default function FoodScreen() {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { locale: appLocale } = useFormatAppNumber();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const {
    units,
    isAiConfigured,
    isAiMealPhotoEnabled,
    intuitiveEatingMode,
    nutritionDisplay,
    enableFastedDay,
    foodDiaryCompact,
    foodDiaryGrouping,
  } = useSettings();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const { openCoach } = useCoach();
  const { showSnackbar } = useSnackbar();
  const router = useRouter();
  const { openCamera, setCurrentDate } = useSmartCamera();
  const hasCamera = useHasCamera();
  const {
    handleFoodCardPress,
    handleFoodMenuPress,
    closeFoodDetails,
    closeFoodLogDetails,
    closeFoodMenu,
    isDuplicateMode,
    isFoodDetailsModalVisible,
    isFoodMenuVisible,
    openDuplicate,
    openEdit,
    selectedFoodItem,
    selectedFoodLogDetails,
  } = useFoodItemUi();

  const {
    addFoodModalPreselectedMealType,
    clearMealSelection,
    clearMealType,
    closeAddFoodModal,
    closeCreateMeal,
    closeMealInsights,
    closeMealMenu,
    closeMergeDuplicates,
    createMealInitialFoods,
    handleAddFoodToMeal,
    handleMealMenuPress,
    isAddFoodModalVisible,
    isCreateMealModalVisible,
    isMealInsightsLoading,
    isMealInsightsVisible,
    isMealMenuVisible,
    isMergeDuplicatesLoading,
    isMergeDuplicatesVisible,
    openAddFoodModal,
    openCreateMeal,
    openMealInsights,
    openMergeDuplicates,
    selectedMealForMenu,
    selectedMealType,
    selectMealType,
    setMealInsightsLoading,
    setMergeDuplicatesLoading,
  } = useMealUi();

  const {
    handleMealGroupCardPress,
    handleMealGroupMenuPress,
    clearSelectedMealGroup,
    closeGroupInsights,
    closeMealGroupDetails,
    closeMealGroupMenu,
    isMealGroupDetailsVisible,
    isMealGroupInsightsLoading,
    isMealGroupInsightsVisible,
    isMealGroupMenuVisible,
    openGroupInsights,
    selectedMealGroup,
    selectedMealGroupForDetails,
    setGroupInsightsLoading,
  } = useMealGroupUi();

  const screenModals = useFoodScreenModals();
  const { incoming: incomingFoodLog, clearIncoming: clearIncomingFoodLog } = useIncomingOpenLink(
    'food',
    screenModals.externalFoodLog.open
  );
  const { incoming: incomingShareLink, clearIncoming: clearIncomingShareLink } =
    useIncomingOpenLink('share', screenModals.shareLink.open);
  const { shareLink } = useShareLink();

  const {
    date: dateParam,
    open: openParam,
    openKey,
  } = useLocalSearchParams<{ date?: string; open?: string; openKey?: string }>();

  const handledOpenKeyRef = useRef<string | undefined>(undefined);
  const openMyMealsModal = screenModals.myMeals.open;
  const openCopyDayModal = screenModals.copyDay.open;

  useEffect(() => {
    if (!openParam || handledOpenKeyRef.current === openKey) {
      return;
    }

    handledOpenKeyRef.current = openKey;
    if (openParam === 'myMeals') {
      openMyMealsModal();
    } else if (openParam === 'copyDay') {
      openCopyDayModal();
    }
  }, [openParam, openKey, openMyMealsModal, openCopyDayModal]);

  const today = useLocalToday();
  const [selectedDate, setSelectedDate] = useKeyedState<Date>(
    (previous) => {
      if (previous === undefined || (dateParam && dateParam !== previous.deps[0])) {
        return localCalendarDayFromParam(dateParam);
      }

      const previousToday = previous.deps[1] as number;
      return (
        followTodayAfterRollover(localDayStartMs(previous.value), previousToday, today) ??
        previous.value
      );
    },
    [dateParam, today]
  );

  const { copyScope, openWholeCopyDay } = useDiaryVoiceActions({
    setSelectedDate,
    selectMealType,
    openCopyDay: screenModals.copyDay.open,
    openFoodSearch: screenModals.foodSearch.open,
    isTaskOpen:
      screenModals.copyDay.visible ||
      screenModals.foodSearch.visible ||
      screenModals.createCustomFood.visible,
  });

  const [shareTarget, setShareTarget] = useState<ShareSendTarget | null>(null);

  useEffect(() => {
    setCurrentDate(selectedDate);
    return () => setCurrentDate(undefined);
  }, [selectedDate, setCurrentDate]);

  const {
    logs,
    dailyNutrients,
    secondaryNutrients,
    isLoading,
    refresh,
    totalCount,
    nutritionGoal,
    resolvedMacros,
  } = useDailyNutritionSummary({
    date: selectedDate,
    enableReactivity: true,
    visible: true,
  });
  const { goal: currentNutritionGoal } = useCurrentNutritionGoal();

  const [resolvedLogs, setResolvedLogs] = useState<ResolvedLogEntry[]>([]);
  const [isResolvingRelations, setIsResolvingRelations] = useState(false);

  const isScreenLoading = isLoading || isResolvingRelations;

  const closeEditCurrentGoal = screenModals.editCurrentGoal.close;
  const setSavedForLaterHasItems = screenModals.savedForLater.setHasItems;

  const handleSaveCurrentNutritionGoal = useCallback(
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
        closeEditCurrentGoal();
      } catch (error) {
        handleError(error, 'food.saveCurrentNutritionGoal', {
          snackbarMessage: t('errors.somethingWentWrong'),
          consoleMessage: 'Failed to update current nutrition goal:',
        });
      }
    },
    [currentNutritionGoal, closeEditCurrentGoal, t]
  );

  const checkSavedMeals = useCallback(async () => {
    try {
      const hasGroups = await SavedForLaterService.hasAnyGroups();
      setSavedForLaterHasItems(hasGroups);
    } catch (error) {
      console.error('Error checking saved meals:', error);
    }
  }, [setSavedForLaterHasItems]);

  useEffect(() => {
    void checkSavedMeals();
  }, [checkSavedMeals]);

  useEffect(() => {
    let cancelled = false;

    const resolve = async () => {
      setIsResolvingRelations(true);
      setResolvedLogs([]);

      try {
        const resolved = await Promise.all(
          logs.map(async (log) => {
            let food: Food | null = null;
            try {
              food = await log.food;
            } catch {}

            const [nutrients, gramWeight, displayName] = await Promise.all([
              log.getNutrients(),
              log.getGramWeight(),
              log.getDisplayName(),
            ]);
            return { log, food, nutrients, gramWeight, displayName };
          })
        );

        if (!cancelled) {
          setResolvedLogs(resolved);
          setIsResolvingRelations(false);
        }
      } catch {
        if (!cancelled) {
          setResolvedLogs([]);
          setIsResolvingRelations(false);
        }
      }
    };

    inBackground(resolve(), 'FoodScreen.resolve');
    return () => {
      cancelled = true;
    };
  }, [logs]);

  const effectiveGoalCalories =
    resolvedMacros?.totalCalories ?? nutritionGoal?.totalCalories ?? 2500;
  const effectiveGoalProtein = resolvedMacros?.protein ?? nutritionGoal?.protein ?? 150;
  const effectiveGoalCarbs = resolvedMacros?.carbs ?? nutritionGoal?.carbs ?? 250;
  const effectiveGoalFats = resolvedMacros?.fats ?? nutritionGoal?.fats ?? 80;
  const effectiveGoalFiber = resolvedMacros?.fiber ?? nutritionGoal?.fiber ?? 0;

  const caloriesData = useMemo(() => {
    const consumedCalories = dailyNutrients?.calories || 0;
    const percentage = Math.round((consumedCalories / effectiveGoalCalories) * 100);

    return {
      consumed: consumedCalories,
      total: effectiveGoalCalories,
      percentage,
    };
  }, [dailyNutrients, effectiveGoalCalories]);

  const mealsByType = useMemo(() => {
    const meals: Record<string, (typeof resolvedLogs)[number][]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
      other: [],
    };

    resolvedLogs.forEach((entry) => {
      if (entry.log.type && meals[entry.log.type]) {
        meals[entry.log.type].push(entry);
      }
    });

    return meals;
  }, [resolvedLogs]);

  const ungroupedByType = useMemo(() => {
    const meals: Record<string, (typeof resolvedLogs)[number][]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
      other: [],
    };

    resolvedLogs.forEach((entry) => {
      if (entry.log.type && meals[entry.log.type] && !entry.log.groupId) {
        meals[entry.log.type].push(entry);
      }
    });

    return meals;
  }, [resolvedLogs]);

  const mealGroupsByType = useMemo(() => {
    const groups: Record<string, MealGroup[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
      other: [],
    };

    const groupMap: Record<string, Record<string, (typeof resolvedLogs)[number][]>> = {
      breakfast: {},
      lunch: {},
      dinner: {},
      snack: {},
      other: {},
    };

    resolvedLogs.forEach((entry) => {
      const type = entry.log.type;
      const gid = entry.log.groupId;
      if (type && gid && groupMap[type]) {
        if (!groupMap[type][gid]) {
          groupMap[type][gid] = [];
        }

        groupMap[type][gid].push(entry);
      }
    });

    Object.entries(groupMap).forEach(([type, typeGroups]) => {
      Object.entries(typeGroups).forEach(([groupId, entries]) => {
        groups[type].push({
          groupId,
          mealName: entries[0]?.log.loggedMealName || entries[0]?.displayName || '',
          entries,
          totalNutrients: sumMacros(entries),
        });
      });
    });

    return groups;
  }, [resolvedLogs]);

  const mealGroupForDetails = useMemo(() => {
    if (!selectedMealGroupForDetails) {
      return null;
    }

    const mealType = selectedMealGroupForDetails.entries[0]?.log.type;
    const live = mealType
      ? mealGroupsByType[mealType]?.find(
          (group) => group.groupId === selectedMealGroupForDetails.groupId
        )
      : undefined;

    return live ?? selectedMealGroupForDetails;
  }, [selectedMealGroupForDetails, mealGroupsByType]);

  const diarySelection = useFoodDiarySelection({
    dayKey: selectedDate.getTime(),
    ungroupedByType,
    mealGroupsByType,
  });

  const [actionRequest, setActionRequest] = useState<DiaryActionRequest | null>(null);
  const finishActionRequest = () => {
    setActionRequest(null);
    diarySelection.clear();
  };

  const deleteWithUndo = useDiaryDelete({ onDeleted: diarySelection.clear, refresh });
  const startDiaryAction = (kind: DiaryActionKind, target: DiaryActionTarget) => {
    if (kind === 'delete') {
      void deleteWithUndo(target);
      return;
    }

    setActionRequest({ ...target, panel: kind });
  };

  const requestFoodAction = (kind: DiaryActionKind) => {
    const entry = selectedFoodItem;
    closeFoodMenu(true);
    if (entry) {
      startDiaryAction(kind, {
        scope: 'food',
        subjectName: entry.displayName,
        selection: resolveDiarySelection(
          new Set([diaryLogKey(entry.log.id)]),
          ungroupedByType,
          mealGroupsByType
        ),
      });
    }
  };

  const requestMealAction = (kind: DiaryActionKind) => {
    const mealType = selectedMealForMenu;
    closeMealMenu(true);
    if (mealType) {
      startDiaryAction(kind, {
        scope: 'meal',
        subjectName: t(`food.meals.${mealType === 'snack' ? 'snacks' : mealType}`),
        selection: resolveDiarySelection(
          cardKeysOfMeal(mealType, ungroupedByType, mealGroupsByType),
          ungroupedByType,
          mealGroupsByType
        ),
      });
    }
  };

  const requestGroupAction = (kind: DiaryActionKind) => {
    const group = selectedMealGroup;
    closeMealGroupMenu(true);
    const mealType = group?.entries[0]?.log.type;
    if (group && mealType) {
      startDiaryAction(kind, {
        scope: 'group',
        subjectName: group.mealName,
        selection: resolveDiarySelection(
          new Set([diaryGroupKey(mealType, group.groupId)]),
          ungroupedByType,
          mealGroupsByType
        ),
      });
    }
  };

  const [mealGroupImageUrls, setMealGroupImageUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let isMounted = true;

    async function loadMealGroupImageUrls() {
      const allGroupIds = new Set<string>();
      for (const groups of Object.values(mealGroupsByType)) {
        for (const group of groups) {
          allGroupIds.add(group.groupId);
        }
      }

      if (allGroupIds.size === 0) {
        if (isMounted) {
          setMealGroupImageUrls({});
        }

        return;
      }

      const results = await Promise.all(
        [...allGroupIds].map(async (id) => {
          const url = await MealService.getMealImageUrl(id);
          return [id, url] as const;
        })
      );

      if (!isMounted) {
        return;
      }

      const map: Record<string, string> = {};
      for (const [id, url] of results) {
        if (url) {
          map[id] = url;
        }
      }

      setMealGroupImageUrls(map);
    }

    void loadMealGroupImageUrls();

    return () => {
      isMounted = false;
    };
  }, [mealGroupsByType]);

  const hasNoFood = !isScreenLoading && totalCount === 0;
  const {
    confirmVisible: fastingConfirmVisible,
    fastingLoading,
    isFastedDayView,
    showFastingMarkPrompt,
    openConfirm: openFastingConfirm,
    closeConfirm: closeFastingConfirm,
    markFastedDay: handleMarkFastedDay,
    unmarkFastedDay: handleUnmarkFastedDay,
  } = useFastingDay({
    enabled: enableFastedDay,
    selectedDate,
    hasLoggedFoodOnSelectedDay: logs.length > 0,
  });
  const showTrackedDayContent = !hasNoFood;
  const reviewStatus = useWeeklyReviewStatus();
  const showReviewCard =
    !!reviewStatus?.ready || !resolvedMacros || !showTrackedDayContent || isFastedDayView;
  const showCopyDayPrompt = !isScreenLoading && showTrackedDayContent && logs.length === 0;

  const handleSendMealGroupToPhone = () => {
    const mealGroup = selectedMealGroup;
    closeMealGroupMenu(true);
    if (mealGroup) {
      setShareTarget(mealGroupShareTarget(mealGroup));
    }
  };

  const handleShareMealGroupLink = () => {
    const mealGroup = selectedMealGroup;
    closeMealGroupMenu(true);
    if (mealGroup) {
      void shareLink(mealGroupShareTarget(mealGroup));
    }
  };

  const handleMealGroupGetInsights = () => {
    openGroupInsights();
  };

  const handleSaveMealForLater = async (
    logs: NutritionLog[],
    mealType: MealType,
    percentage: number = 100,
    note?: string
  ) => {
    screenModals.savedForLater.setLoading(true);
    try {
      const dateStr = formatLocalCalendarDayIso(new Date(selectedDate));
      const defaultName = t('food.mealGroup.savedMealDefaultName', {
        date: dateStr,
        mealType: t(`food.meals.${mealType as any}`),
      });

      await SavedForLaterService.saveGroupForLater(
        logs,
        defaultName,
        mealType,
        selectedDate.getTime(),
        percentage,
        note
      );

      showSnackbar('success', t('food.mealGroup.saveForLaterSuccess'));
      await refresh();
      await checkSavedMeals();
    } catch (error) {
      handleError(error, 'food.handleSaveMealForLater', {
        snackbarMessage: t('food.mealGroup.saveForLaterError'),
      });
    } finally {
      screenModals.savedForLater.setLoading(false);
    }
  };

  const handleSubmitMealGroupInsights = async (userRemarks: string) => {
    if (!selectedMealGroup) {
      return;
    }

    setGroupInsightsLoading(true);
    await flushLoadingPaint();
    try {
      const aiConfig = await AiService.getAiConfig();
      if (!aiConfig) {
        showSnackbar('error', t('food.actions.getMealInsightsError'));
        return;
      }

      const foods = selectedMealGroup.entries.map((e) => ({
        name: e.displayName,
        gramWeight: e.gramWeight,
      }));
      const totals = sumMacros(selectedMealGroup.entries);

      const mealType = selectedMealGroup.entries[0]?.log.type || 'other';

      if (isCoachReplyBusy()) {
        showSnackbar('error', t('coach.errors.replyInProgress'));
        return;
      }

      await SettingsService.setCoachConversationContext('nutrition');
      void startCoachReply({
        kind: 'mealCritique',
        aiConfig,
        context: 'nutrition',
        mealType,
        foods,
        totals,
        userRemarks,
      });
      closeGroupInsights();
      openCoach();
    } catch (error) {
      handleError(error, 'food.getMealGroupInsights', {
        snackbarMessage: t('food.actions.getMealInsightsError'),
      });
    } finally {
      setGroupInsightsLoading(false);
    }
  };

  const handleUnpackMealGroup = async () => {
    const mealGroup = selectedMealGroup;
    closeMealGroupMenu(true);
    if (!mealGroup) {
      return;
    }

    const groupLogs = mealGroup.entries.map((entry) => entry.log);
    try {
      await NutritionService.ungroupNutritionLogs(groupLogs);
      showSnackbar(
        'success',
        t('food.mealGroup.unpackSuccess', { count: groupLogs.length, name: mealGroup.mealName }),
        {
          duration: 6000,
          action: t('food.mealGroup.undo'),
          onAction: () => {
            NutritionService.groupNutritionLogs(groupLogs, { groupId: mealGroup.groupId })
              .then(() => refresh())
              .catch((error) =>
                handleError(error, 'food.undoUnpackMealGroup', {
                  snackbarMessage: t('food.mealGroup.unpackUndoError'),
                })
              );
          },
        }
      );
      await refresh();
    } catch (error) {
      handleError(error, 'food.unpackMealGroup', {
        snackbarMessage: t('food.mealGroup.unpackError'),
      });
    }
  };

  const handleSendFoodToPhone = () => {
    const food = selectedFoodItem?.food;
    closeFoodMenu(true);
    if (food) {
      setShareTarget({ foodId: food.id, hasImage: Boolean(food.imageUrl), kind: 'food' });
    }
  };

  const handleShareFoodLink = () => {
    const food = selectedFoodItem?.food;
    closeFoodMenu(true);
    if (food) {
      void shareLink({ foodId: food.id, kind: 'food' });
    }
  };

  const sendToPhoneMenuItem = (descriptionKey: string, onPress: () => void) => ({
    icon: QrCode,
    iconColor: theme.colors.status.purple,
    title: t('food.actions.sendToPhone'),
    description: t(descriptionKey),
    onPress,
  });

  const shareLinkMenuItem = (descriptionKey: string, onPress: () => void) => ({
    icon: Link2,
    iconColor: theme.colors.status.purple,
    title: t('food.actions.shareLink'),
    description: t(descriptionKey),
    onPress,
  });

  const foodMenuItems = [
    {
      icon: Edit,
      iconColor: theme.colors.accent.primary,
      title: t('food.actions.edit'),
      description: t('food.actions.editDesc'),
      onPress: openEdit,
    },
    ...(selectedFoodItem &&
    portionIncreaseSubject(selectedFoodItem.log, selectedFoodItem.gramWeight)
      ? [
          {
            icon: Plus,
            iconColor: theme.colors.accent.primary,
            title: t('food.actions.increasePortion'),
            description: t('food.actions.increasePortionDesc'),
            onPress: () => requestFoodAction('increase'),
          },
        ]
      : []),
    {
      icon: Copy,
      iconColor: theme.colors.status.purple,
      title: t('food.actions.duplicate'),
      description: t('food.actions.duplicateDesc'),
      onPress: openDuplicate,
    },
    {
      icon: ArrowRight,
      iconColor: theme.colors.status.purple,
      title: t('food.actions.move'),
      description: t('food.actions.moveDesc'),
      onPress: () => requestFoodAction('move'),
    },
    {
      icon: Scissors,
      iconColor: theme.colors.status.warning,
      title: t('food.actions.split'),
      description: t('food.actions.splitDesc'),
      onPress: () => requestFoodAction('split'),
    },
    ...(selectedFoodItem?.food
      ? [
          sendToPhoneMenuItem('food.actions.sendFoodToPhoneDesc', handleSendFoodToPhone),
          shareLinkMenuItem('food.actions.shareFoodLinkDesc', handleShareFoodLink),
        ]
      : []),
    {
      icon: Save,
      iconColor: theme.colors.accent.primary,
      title: t('food.mealGroup.saveForLater'),
      description: t('food.mealGroup.saveForLaterDesc'),
      onPress: () => {
        closeFoodMenu();
        if (selectedFoodItem) {
          screenModals.savedForLater.request([selectedFoodItem.log], selectedFoodItem.log.type);
          closeFoodMenu(true);
        }
      },
    },
    {
      icon: Trash2,
      iconColor: theme.colors.status.error,
      title: t('food.actions.delete'),
      description: t('food.actions.deleteDesc'),
      onPress: () => requestFoodAction('delete'),
    },
  ];

  const handleCreateMealFromFood = () => {
    closeMealMenu();
    if (!selectedMealForMenu) {
      return;
    }

    const items = mealFoodsFromEntries(mealsByType[selectedMealForMenu] || []);

    if (items.length === 0) {
      showSnackbar('error', t('food.createMeal.noFoods') ?? t('common.error'));
      clearMealSelection();
      return;
    }

    openCreateMeal(items);
  };

  const takeMealSectionShareTarget = (): Extract<
    ShareSendTarget,
    { kind: 'loggedMeal' }
  > | null => {
    const mealType = selectedMealForMenu;
    closeMealMenu();
    if (!mealType) {
      return null;
    }

    const logs = (mealsByType[mealType] || []).map((entry) => entry.log);
    clearMealSelection();
    if (logs.length === 0) {
      showSnackbar('error', t('food.createMeal.noFoods'));
      return null;
    }

    return {
      kind: 'loggedMeal',
      logs,
      name: t('opticalTransfer.share.loggedMealName', {
        date: formatLocalCalendarDayNumericIntl(selectedDate, appLocale),
        meal: t(`food.meals.${mealType}`),
      }),
    };
  };

  const handleSendMealToPhone = () => {
    const target = takeMealSectionShareTarget();
    if (target) {
      setShareTarget(target);
    }
  };

  const handleShareMealLink = () => {
    const target = takeMealSectionShareTarget();
    if (target) {
      void shareLink(target);
    }
  };

  const handleSendDayToPhone = () => {
    screenModals.dailySummaryMenu.close();
    setShareTarget({
      dayKey: nutritionDayShareKey(selectedDate),
      kind: 'nutritionDay',
      logs,
    });
  };

  const handleMergeDuplicates = () => {
    closeMealMenu();
    if (!selectedMealForMenu) {
      return;
    }

    const mealFoods = mealsByType[selectedMealForMenu] || [];
    if (!mealHasUngroupedDuplicateFoods(mealFoods)) {
      showSnackbar('success', t('food.actions.mergeDuplicatesNone'));
      clearMealSelection();
      return;
    }

    openMergeDuplicates();
  };

  const handleConfirmMergeDuplicates = async () => {
    const entries = selectedMealForMenu
      ? mealsByType[selectedMealForMenu] || []
      : selectedMealGroup?.entries || [];

    if (entries.length === 0) {
      return;
    }

    setMergeDuplicatesLoading(true);
    await flushLoadingPaint();
    try {
      const grouped = new Map<string, typeof entries>();
      for (const entry of entries) {
        if (!entry.log.foodId) {
          continue;
        }

        const existing = grouped.get(entry.log.foodId) || [];
        existing.push(entry);
        grouped.set(entry.log.foodId, existing);
      }

      const toUpdate: { log: (typeof entries)[number]['log']; newAmount: number }[] = [];
      const toDelete: (typeof entries)[number]['log'][] = [];

      for (const group of grouped.values()) {
        if (group.length <= 1) {
          continue;
        }

        const totalGrams = group.reduce((sum, e) => sum + e.gramWeight, 0);
        toUpdate.push({ log: group[0].log, newAmount: totalGrams });
        for (let i = 1; i < group.length; i++) {
          toDelete.push(group[i].log);
        }
      }

      await NutritionService.mergeDuplicateNutritionLogs(toUpdate, toDelete);
      confirmHaptic();
      await refresh();
    } catch (error) {
      handleError(error, 'food.mergeDuplicateFoods', {
        snackbarMessage: t('food.actions.mergeDuplicatesError'),
        consoleMessage: 'Error merging duplicate foods:',
      });
    } finally {
      closeMergeDuplicates();
      if (selectedMealForMenu) {
        clearMealSelection();
      }

      if (selectedMealGroup) {
        clearSelectedMealGroup();
      }
    }
  };

  const handleConfirmCopyDay = async (logIds: string[], sourceDate: Date) => {
    screenModals.copyDay.setLoading(true);
    await flushLoadingPaint();
    try {
      const meals = copyScope?.meals;
      const sourceLogs = meals
        ? await NutritionService.getNutritionLogsForMeal(sourceDate, meals.source)
        : await NutritionService.getNutritionLogsForDate(sourceDate);
      const selectedIds = new Set(logIds);
      const logsToCopy = sourceLogs.filter((log) => selectedIds.has(log.id));
      const count = await NutritionService.transferNutritionLogs(
        logsToCopy,
        'copy',
        selectedDate,
        meals?.target ?? KEEP_MEAL_TYPES
      );
      showSnackbar('success', t('food.actions.copyDaySuccess', { count }));
      await refresh();
    } catch (error) {
      handleError(error, 'food.copyDayFromHistory', {
        snackbarMessage: t('food.actions.copyDayError'),
        consoleMessage: 'Error copying day from history:',
      });
    } finally {
      screenModals.copyDay.setLoading(false);
    }
  };

  const handleGetMealInsights = () => {
    openMealInsights();
  };

  const handleSubmitMealInsights = async (userRemarks: string) => {
    if (!selectedMealForMenu) {
      return;
    }

    setMealInsightsLoading(true);
    await flushLoadingPaint();
    try {
      const aiConfig = await AiService.getAiConfig();
      if (!aiConfig) {
        showSnackbar('error', t('food.actions.getMealInsightsError'));
        return;
      }

      const mealFoods = mealsByType[selectedMealForMenu] || [];
      const foods = mealFoods.map((e) => ({ name: e.displayName, gramWeight: e.gramWeight }));
      const totals = sumMacros(mealFoods);

      if (isCoachReplyBusy()) {
        showSnackbar('error', t('coach.errors.replyInProgress'));
        return;
      }

      await SettingsService.setCoachConversationContext('nutrition');
      void startCoachReply({
        kind: 'mealCritique',
        aiConfig,
        context: 'nutrition',
        mealType: selectedMealForMenu,
        foods,
        totals,
        userRemarks,
      });
      closeMealInsights();
      openCoach();
    } catch (error) {
      handleError(error, 'food.getMealInsights', {
        snackbarMessage: t('food.actions.getMealInsightsError'),
        consoleMessage: 'Error getting meal insights:',
      });
    } finally {
      setMealInsightsLoading(false);
    }
  };

  const showMergeDuplicatesInMealMenu =
    selectedMealForMenu != null &&
    mealHasUngroupedDuplicateFoods(mealsByType[selectedMealForMenu] || []);

  const mealMenuItems = [
    ...(isAiConfigured
      ? [
          {
            icon: Sparkles,
            iconColor: theme.colors.accent.primary,
            title: t('food.actions.getMealInsights'),
            description: t('food.actions.getMealInsightsDesc'),
            onPress: handleGetMealInsights,
          },
        ]
      : []),
    {
      icon: UtensilsCrossed,
      iconColor: theme.colors.accent.primary,
      title: t('food.actions.createMeal'),
      description: t('food.actions.createMealDesc'),
      onPress: handleCreateMealFromFood,
    },
    {
      icon: Scale,
      iconColor: theme.colors.accent.primary,
      title: t('food.actions.scaleMealPortion'),
      description: t('food.actions.scaleMealPortionDesc'),
      onPress: () => requestMealAction('scale'),
    },
    ...(showMergeDuplicatesInMealMenu
      ? [
          {
            icon: GitMerge,
            iconColor: theme.colors.accent.primary,
            title: t('food.actions.mergeDuplicates'),
            description: t('food.actions.mergeDuplicatesDesc'),
            onPress: handleMergeDuplicates,
          },
        ]
      : []),
    {
      icon: Copy,
      iconColor: theme.colors.status.purple,
      title: t('food.actions.copyToAnotherDay'),
      description: t('food.actions.copyToAnotherDayDesc'),
      onPress: () => requestMealAction('copy'),
    },
    {
      icon: ArrowRight,
      iconColor: theme.colors.status.purple,
      title: t('food.actions.moveToAnotherDay'),
      description: t('food.actions.moveToAnotherDayDesc'),
      onPress: () => requestMealAction('move'),
    },
    {
      icon: Scissors,
      iconColor: theme.colors.status.warning,
      title: t('food.actions.splitMeal'),
      description: t('food.actions.splitMealDesc'),
      onPress: () => requestMealAction('split'),
    },
    sendToPhoneMenuItem('food.actions.sendMealToPhoneDesc', handleSendMealToPhone),
    shareLinkMenuItem('food.actions.shareMealLinkDesc', handleShareMealLink),
    {
      icon: Save,
      iconColor: theme.colors.accent.primary,
      title: t('food.mealGroup.saveForLater'),
      description: t('food.mealGroup.saveForLaterDesc'),
      onPress: () => {
        closeMealMenu();
        if (selectedMealForMenu) {
          const mealFoods = mealsByType[selectedMealForMenu] || [];
          screenModals.savedForLater.request(
            mealFoods.map((e) => e.log),
            selectedMealForMenu
          );
          clearMealSelection();
        }
      },
    },
    {
      icon: Trash2,
      iconColor: theme.colors.status.error,
      title: t('food.actions.deleteAll'),
      description: t('food.actions.deleteAllDesc'),
      onPress: () => requestMealAction('delete'),
    },
  ];

  const mealGroupMenuItems = [
    ...(isAiConfigured
      ? [
          {
            icon: Sparkles,
            iconColor: theme.colors.accent.primary,
            title: t('food.actions.getMealInsights'),
            description: t('food.actions.getMealInsightsDesc'),
            onPress: handleMealGroupGetInsights,
          },
        ]
      : []),
    {
      icon: Scale,
      iconColor: theme.colors.accent.primary,
      title: t('food.actions.scaleMealPortion'),
      description: t('food.actions.scaleMealPortionDesc'),
      onPress: () => requestGroupAction('scale'),
    },
    ...(selectedMealGroup && selectedMealGroup.entries.length > 1
      ? [
          {
            icon: Ungroup,
            iconColor: theme.colors.accent.primary,
            title: t('food.mealGroup.unpack'),
            description: t('food.mealGroup.unpackDesc'),
            onPress: handleUnpackMealGroup,
          },
        ]
      : []),
    {
      icon: Copy,
      iconColor: theme.colors.status.purple,
      title: t('food.actions.copyToAnotherDay'),
      description: t('food.actions.copyToAnotherDayDesc'),
      onPress: () => requestGroupAction('copy'),
    },
    {
      icon: ArrowRight,
      iconColor: theme.colors.status.purple,
      title: t('food.actions.moveToAnotherDay'),
      description: t('food.actions.moveToAnotherDayDesc'),
      onPress: () => requestGroupAction('move'),
    },
    {
      icon: Scissors,
      iconColor: theme.colors.status.warning,
      title: t('food.actions.splitMeal'),
      description: t('food.actions.splitMealDesc'),
      onPress: () => requestGroupAction('split'),
    },
    sendToPhoneMenuItem('food.actions.sendMealToPhoneDesc', handleSendMealGroupToPhone),
    shareLinkMenuItem('food.actions.shareMealLinkDesc', handleShareMealGroupLink),
    {
      icon: Save,
      iconColor: theme.colors.accent.primary,
      title: t('food.mealGroup.saveForLater'),
      description: t('food.mealGroup.saveForLaterDesc'),
      onPress: () => {
        closeMealGroupMenu();
        if (selectedMealGroup) {
          screenModals.savedForLater.request(
            selectedMealGroup.entries.map((e) => e.log),
            selectedMealGroup.entries[0]?.log.type || 'other'
          );
          clearSelectedMealGroup();
        }
      },
    },
    {
      icon: Trash2,
      iconColor: theme.colors.status.error,
      title: t('food.actions.deleteAll'),
      description: t('food.actions.deleteAllDesc'),
      titleColor: theme.colors.status.error,
      onPress: () => requestGroupAction('delete'),
    },
  ];

  const openDiaryCamera = (
    mode: CameraMode,
    { hideCameraModePicker = false, withMealType = true } = {}
  ) =>
    openCamera({
      mode,
      hideCameraModePicker,
      showBarcodeTextSearch: mode === 'barcode-scan',
      logDate: selectedDate,
      mealType: withMealType ? selectedMealType : undefined,
    });

  const handleQuickScan = hasCamera
    ? () => openDiaryCamera('barcode-scan', { withMealType: false })
    : undefined;

  const handleAddFoodAiCamera =
    hasCamera && isAiMealPhotoEnabled
      ? () => {
          closeAddFoodModal();
          openDiaryCamera('ai-meal-photo');
        }
      : undefined;

  const handleAddFoodBarcode = hasCamera
    ? () => {
        closeAddFoodModal();
        openDiaryCamera('barcode-scan');
      }
    : undefined;

  const handleSearchBarcode = hasCamera
    ? () => {
        screenModals.foodSearch.close();
        openDiaryCamera('barcode-scan', { hideCameraModePicker: true });
      }
    : undefined;

  let mergeDuplicatesMealName = '';
  if (selectedMealGroup) {
    mergeDuplicatesMealName = selectedMealGroup.mealName;
  } else if (selectedMealForMenu) {
    mergeDuplicatesMealName = t(
      `food.meals.${selectedMealForMenu === 'snack' ? 'snacks' : selectedMealForMenu}`
    );
  }

  return (
    <MasterLayout>
      <ScreenHeader
        title={t('home.navigation.food')}
        destination="food"
        lockArea="nutrition"
        center={
          <DateNavigator
            compact
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            loadDayStatuses={loadNutritionDayStatuses}
          />
        }
      />
      <AreaLockGate area="nutrition">
        <View className="flex-1 bg-bg-primary">
          <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
            <View className="gap-6 px-4 pt-6">
              {isScreenLoading ? (
                <>
                  <View
                    className="rounded-card border bg-bg-card p-5"
                    style={{ borderColor: theme.colors.background.ink5 }}
                  >
                    <View className="mb-4 flex-row items-center justify-between">
                      <View className="gap-2">
                        <SkeletonLoader width={theme.size['120']} height={theme.size['4']} />
                        <SkeletonLoader width={theme.size['20']} height={theme.size['8']} />
                      </View>
                      <SkeletonLoader width={theme.size['60']} height={theme.size['6']} />
                    </View>
                    <SkeletonLoader
                      width="100%"
                      height={theme.size['2']}
                      borderRadius={theme.borderRadius.xs}
                    />
                    <View className="mt-4 flex-row gap-2">
                      <SkeletonLoader
                        width="33%"
                        height={theme.size['60']}
                        borderRadius={theme.borderRadius.sm}
                      />
                      <SkeletonLoader
                        width="33%"
                        height={theme.size['60']}
                        borderRadius={theme.borderRadius.sm}
                      />
                      <SkeletonLoader
                        width="33%"
                        height={theme.size['60']}
                        borderRadius={theme.borderRadius.sm}
                      />
                    </View>
                  </View>

                  {[1, 2, 3].map((i) => (
                    <View
                      key={i}
                      className="flex-row items-center justify-between rounded-card border bg-bg-card p-4"
                      style={{ borderColor: theme.colors.background.ink5 }}
                    >
                      <View className="flex-row items-center gap-3">
                        <SkeletonLoader
                          width={theme.size['10']}
                          height={theme.size['10']}
                          borderRadius={theme.borderRadius.xl}
                        />
                        <View className="gap-1">
                          <SkeletonLoader width={theme.size['96']} height={theme.size['4']} />
                          <SkeletonLoader width={theme.size['16']} height={theme.size['3']} />
                        </View>
                      </View>
                      <SkeletonLoader width={theme.size['12']} height={theme.size['4']} />
                    </View>
                  ))}
                </>
              ) : null}

              {showReviewCard && (isScreenLoading || !showTrackedDayContent || isFastedDayView) ? (
                <WeeklyReviewCard compact />
              ) : null}

              {!isScreenLoading && hasNoFood ? (
                <EmptyStateCard
                  icon={UtensilsCrossed}
                  title={t('emptyStates.foods.title')}
                  description={t('emptyStates.foods.description')}
                  buttonLabel={t('emptyStates.foods.buttonLabel')}
                  buttonVariant="secondary"
                  onButtonPress={() => openAddFoodModal()}
                />
              ) : null}

              {!isScreenLoading && showTrackedDayContent && isFastedDayView ? (
                <AnimatedContent key="fasted-day" style={{ gap: theme.spacing.gap['xl'] }}>
                  <FastingDayCard
                    isFasted
                    onMark={openFastingConfirm}
                    onUnmark={handleUnmarkFastedDay}
                    loading={fastingLoading}
                  />
                </AnimatedContent>
              ) : null}

              {!isScreenLoading && showTrackedDayContent && !isFastedDayView ? (
                <AnimatedContent key="tracking" style={{ gap: theme.spacing.gap['xl'] }}>
                  <>
                    <DailySummaryCard
                      calories={{
                        consumed: caloriesData.consumed,
                        remaining: caloriesData.total - caloriesData.consumed,
                        goal: caloriesData.total,
                      }}
                      macros={{
                        protein: {
                          value: dailyNutrients?.protein || 0,
                          goal: effectiveGoalProtein,
                        },
                        carbs: {
                          value: digestibleCarbs(dailyNutrients?.carbs, dailyNutrients?.fiber),
                          goal: effectiveGoalCarbs,
                        },
                        fats: {
                          value: dailyNutrients?.fat || 0,
                          goal: effectiveGoalFats,
                        },
                        fiber: {
                          value: dailyNutrients?.fiber || 0,
                          goal: effectiveGoalFiber,
                        },
                      }}
                      secondaryNutrients={secondaryNutrients}
                      intuitiveMode={intuitiveEatingMode}
                      nutritionDisplay={nutritionDisplay}
                      menuButton={
                        <MenuButton
                          onPress={screenModals.dailySummaryMenu.open}
                          accessibilityLabel={t('dailySummaryCard.dailySummary')}
                          testID="daily-summary-menu"
                          size="sm"
                          color={theme.colors.text.primary}
                        />
                      }
                    />

                    {showReviewCard ? <WeeklyReviewCard compact /> : null}

                    {showCopyDayPrompt ? <CopyDayPromptCard onPress={openWholeCopyDay} /> : null}

                    {showFastingMarkPrompt ? (
                      <FastingDayCard
                        isFasted={false}
                        onMark={openFastingConfirm}
                        onUnmark={handleUnmarkFastedDay}
                        loading={fastingLoading}
                      />
                    ) : null}

                    <FoodQuickActions
                      onScanBarcode={handleQuickScan}
                      onSearchFood={() => {
                        clearMealType();
                        screenModals.foodSearch.open('all');
                      }}
                      onMyMeals={() => {
                        clearMealType();
                        screenModals.myMeals.open();
                      }}
                      onMoreOptions={() => {
                        openAddFoodModal();
                      }}
                    />

                    <MealSectionsList
                      byMealType={dailyNutrients?.byMealType}
                      ungroupedByType={ungroupedByType}
                      mealGroupsByType={mealGroupsByType}
                      mealGroupImageUrls={mealGroupImageUrls}
                      intuitiveMode={intuitiveEatingMode}
                      compact={foodDiaryCompact}
                      grouping={foodDiaryGrouping}
                      localeTag={i18n.resolvedLanguage ?? i18n.language}
                      callbacks={{
                        onAddFood: handleAddFoodToMeal,
                        onMealMenuPress: handleMealMenuPress,
                        onFoodCardPress: handleFoodCardPress,
                        onFoodMenuPress: handleFoodMenuPress,
                        onMealGroupCardPress: handleMealGroupCardPress,
                        onMealGroupMenuPress: handleMealGroupMenuPress,
                      }}
                      selection={{
                        isSelecting: diarySelection.isSelecting,
                        selectedKeys: diarySelection.selectedKeys,
                        onLongPress: diarySelection.start,
                        onToggle: diarySelection.toggle,
                      }}
                    />
                  </>
                </AnimatedContent>
              ) : null}

              <View className="h-32" />
            </View>
          </ScrollView>
          {diarySelection.isSelecting ? (
            <BulkFoodActions
              selection={diarySelection.selection}
              intuitiveMode={intuitiveEatingMode}
              onClearSelection={diarySelection.clear}
              onRequestAction={(kind) =>
                startDiaryAction(kind, {
                  scope: 'selection',
                  selection: diarySelection.selection,
                  subjectName: '',
                })
              }
              onCreateMeal={openCreateMeal}
              onSaveForLater={screenModals.savedForLater.request}
            />
          ) : null}
        </View>

        <AddFoodModal
          isAiEnabled={isAiConfigured}
          visible={isAddFoodModalVisible}
          showTrackByMealType={!addFoodModalPreselectedMealType}
          hasSavedMeals={screenModals.savedForLater.hasItems}
          onTrackFromSavedPress={screenModals.savedForLater.open}
          onClose={closeAddFoodModal}
          onMealTypeSelect={(mealType) => {
            selectMealType(mealType);
            closeAddFoodModal();
            screenModals.foodSearch.open('all');
          }}
          onAiCameraPress={handleAddFoodAiCamera}
          onScanBarcodePress={handleAddFoodBarcode}
          onSearchFoodPress={() => {
            closeAddFoodModal();
            screenModals.foodSearch.open('all');
          }}
          onCreateCustomFoodPress={() => {
            closeAddFoodModal();
            screenModals.createCustomFood.open();
          }}
          onTrackCustomMealPress={() => {
            closeAddFoodModal();
            screenModals.foodSearch.open('meals');
          }}
          onQuickTrackMealPress={() => {
            screenModals.quickTrackMeal.open();
            closeAddFoodModal();
          }}
          onTrackWithExternalAiPress={() => {
            closeAddFoodModal();
            screenModals.externalFoodLog.open();
          }}
        />

        <ExternalFoodLogModal
          visible={screenModals.externalFoodLog.visible}
          onClose={() => {
            screenModals.externalFoodLog.close();
            clearIncomingFoodLog();
          }}
          incoming={incomingFoodLog}
          logDate={selectedDate}
          initialMealType={addFoodModalPreselectedMealType ?? undefined}
          onLogged={() => {
            inBackground(refresh(), 'FoodScreen.refresh');
            triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG);
          }}
        />

        <ShareLinkImportModal
          visible={screenModals.shareLink.visible}
          onClose={() => {
            screenModals.shareLink.close();
            clearIncomingShareLink();
          }}
          incoming={incomingShareLink}
        />

        <CreateMealModal
          visible={screenModals.quickTrackMeal.visible}
          onClose={screenModals.quickTrackMeal.close}
          mode="quickTrack"
          logDate={selectedDate}
          initialMealType={selectedMealType}
          onTracked={() => {
            inBackground(refresh(), 'FoodScreen.refresh');
            screenModals.quickTrackMeal.close();
          }}
          onFirstNutritionLog={() => triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG)}
          onFirstMealCreated={() => triggerConfetti(ConfettiActivity.FIRST_MEAL_CREATED)}
        />
        <CreateMealModal
          visible={isCreateMealModalVisible}
          onClose={() => {
            closeCreateMeal();
            clearMealSelection();
            closeFoodMenu(true);
          }}
          onSave={() => {
            inBackground(refresh(), 'FoodScreen.refresh');
            closeCreateMeal();
            clearMealSelection();
            closeFoodMenu(true);
          }}
          initialFoods={createMealInitialFoods}
          onFirstMealCreated={() => triggerConfetti(ConfettiActivity.FIRST_MEAL_CREATED)}
        />

        <MyMealsModal
          visible={screenModals.myMeals.visible}
          onClose={screenModals.myMeals.close}
          initialMealType={selectedMealType}
        />

        <CreateCustomFoodModal
          visible={screenModals.createCustomFood.visible}
          trackFoodAfterSave={true}
          onClose={screenModals.createCustomFood.close}
          isAiEnabled={isAiConfigured}
          initialMealType={selectedMealType}
          initialName={screenModals.createCustomFood.initialName}
        />

        <FoodSearchModal
          visible={screenModals.foodSearch.visible}
          onClose={screenModals.foodSearch.close}
          mealType={selectedMealType}
          logDate={selectedDate}
          initialTab={screenModals.foodSearch.initialTab}
          initialQuery={screenModals.foodSearch.initialQuery}
          onFoodTracked={refresh}
          onFirstNutritionLog={() => triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG)}
          onCreatePress={(name) => {
            screenModals.foodSearch.close();
            screenModals.createCustomFood.open(name);
          }}
          onBarcodeScanPress={handleSearchBarcode}
          isAiEnabled={isAiConfigured}
        />

        <ConfirmationModal
          visible={fastingConfirmVisible}
          onClose={closeFastingConfirm}
          onConfirm={handleMarkFastedDay}
          title={t('food.fastingDay.confirmTitle')}
          message={t('food.fastingDay.confirmMessage')}
          confirmLabel={t('food.fastingDay.confirmButton')}
          cancelLabel={t('common.cancel')}
          variant="primary"
          isLoading={fastingLoading}
        />

        <GoalsManagementModal
          visible={screenModals.goalsManagement.visible}
          onClose={screenModals.goalsManagement.close}
          tab="nutrition"
        />

        {currentNutritionGoal ? (
          <NutritionGoalsModal
            visible={screenModals.editCurrentGoal.visible}
            onClose={screenModals.editCurrentGoal.close}
            onSave={handleSaveCurrentNutritionGoal}
            initialGoals={nutritionGoalToInitialValues(currentNutritionGoal)}
            isEditing={true}
          />
        ) : null}

        <DailySummaryBottomMenu
          visible={screenModals.dailySummaryMenu.visible}
          onClose={screenModals.dailySummaryMenu.close}
          onEditCurrentGoalPress={screenModals.editCurrentGoal.open}
          onGoalsManagementPress={screenModals.goalsManagement.open}
          showEditCurrentGoal={currentNutritionGoal != null}
          onCopyDayFromHistoryPress={openWholeCopyDay}
          onSendDayToPhonePress={logs.length > 0 ? handleSendDayToPhone : undefined}
          weeklyReview={
            resolvedMacros
              ? {
                  onPress: () => router.push(WEEKLY_REVIEW_ROUTE),
                  targetsSummary: targetModeSummary(
                    t,
                    i18n.resolvedLanguage ?? i18n.language,
                    resolvedMacros.mode,
                    resolvedMacros.effectiveFrom
                  ),
                }
              : undefined
          }
        />

        <CopyDayFromHistoryModal
          visible={screenModals.copyDay.visible}
          onClose={screenModals.copyDay.close}
          targetDate={selectedDate}
          targetDayItemCount={logs.length}
          initialSourceDate={copyScope?.sourceDay}
          sourceMealType={copyScope?.meals?.source}
          targetMealType={copyScope?.meals?.target}
          onConfirm={handleConfirmCopyDay}
          isLoading={screenModals.copyDay.isLoading}
        />

        <BottomPopUpMenu
          visible={isFoodMenuVisible}
          onClose={closeFoodMenu}
          title={selectedFoodItem?.displayName ?? t('food.generic')}
          subtitle={`${getSimpleServingDisplay(selectedFoodItem?.gramWeight || 0, units, appLocale)} • ${t('common.amount_kcal', { amount: formatEnergyWithUnit(selectedFoodItem?.nutrients?.calories || 0) })}`}
          items={foodMenuItems}
        />

        <BottomPopUpMenu
          visible={isMealMenuVisible}
          onClose={closeMealMenu}
          title={selectedMealForMenu ? t(`food.meals.${selectedMealForMenu}`) : ''}
          subtitle={t('food.actions.mealMenuSubtitle')}
          items={mealMenuItems}
        />

        {/* Optical send. A screen-level sibling on purpose: the menu that opens it dismisses itself
          first, so a modal parked in its children would unmount before it could appear
          (docs/FIXES.md). */}
        {shareTarget ? (
          <ShareOpticalSendModal
            onClose={() => setShareTarget(null)}
            target={shareTarget}
            visible={true}
          />
        ) : null}

        <ConfirmationModal
          visible={
            isMergeDuplicatesVisible
              ? selectedMealForMenu !== null || selectedMealGroup !== null
              : false
          }
          onClose={() => {
            closeMergeDuplicates();
            if (selectedMealForMenu !== null) {
              clearMealSelection();
            }

            if (selectedMealGroup !== null) {
              clearSelectedMealGroup();
            }
          }}
          onConfirm={handleConfirmMergeDuplicates}
          title={t('food.actions.mergeDuplicatesConfirmTitle')}
          message={t('food.actions.mergeDuplicatesConfirmMessage', {
            mealName: mergeDuplicatesMealName,
          })}
          confirmLabel={t('food.actions.mergeDuplicatesConfirm')}
          cancelLabel={t('common.cancel')}
          isLoading={isMergeDuplicatesLoading}
        />

        <MealInsightsModal
          visible={isMealInsightsVisible}
          onClose={closeMealInsights}
          mealType={selectedMealForMenu || 'breakfast'}
          isLoading={isMealInsightsLoading}
          onSubmit={handleSubmitMealInsights}
        />

        <SaveForLaterPortionModal
          visible={screenModals.savedForLater.portionSelectorVisible}
          onClose={() => {
            screenModals.savedForLater.closePortionSelector();
            screenModals.savedForLater.clearPending();
          }}
          onConfirm={async (percentage, note) => {
            if (
              screenModals.savedForLater.pendingLogs &&
              screenModals.savedForLater.pendingMealType
            ) {
              await handleSaveMealForLater(
                screenModals.savedForLater.pendingLogs,
                screenModals.savedForLater.pendingMealType,
                percentage,
                note
              );
            }

            screenModals.savedForLater.closePortionSelector();
            screenModals.savedForLater.clearPending();
          }}
          isLoading={screenModals.savedForLater.isLoading}
          mealType={screenModals.savedForLater.pendingMealType || undefined}
        />

        <SavedForLaterModal
          visible={screenModals.savedForLater.visible}
          onClose={screenModals.savedForLater.close}
          onTracked={async () => {
            await refresh();
            await checkSavedMeals();
          }}
          initialMealType={selectedMealType}
          initialDate={selectedDate}
        />

        <FoodMealTrackingDetailsModal
          visible={isFoodDetailsModalVisible ? !!selectedFoodItem : false}
          onClose={closeFoodDetails}
          food={selectedFoodItem?.food || null}
          foodLog={selectedFoodItem && !isDuplicateMode ? selectedFoodItem.log : undefined}
          initialMealType={
            selectedFoodItem && isDuplicateMode ? selectedFoodItem.log.type : undefined
          }
          initialDate={
            selectedFoodItem && isDuplicateMode
              ? calendarDateFromRecordDay(selectedFoodItem.log.date, selectedFoodItem.log.timezone)
              : undefined
          }
          initialServingSize={
            selectedFoodItem && isDuplicateMode ? selectedFoodItem.gramWeight : undefined
          }
          onNutritionLogTracked={() => triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG)}
          onAddFood={async (_data) => {
            try {
              await refresh();
            } catch (_error) {
              handleError(_error, 'food.handleRefresh', {
                snackbarMessage: t('food.errors.refreshFailed'),
              });

              router.replace('/app/nutrition/food');
            }
          }}
          isAiEnabled={isAiConfigured}
        />

        <FoodMealDetailsModal
          visible={selectedFoodLogDetails !== null}
          onClose={closeFoodLogDetails}
          onSaved={refresh}
          entry={selectedFoodLogDetails}
        />

        <BottomPopUpMenu
          visible={isMealGroupMenuVisible}
          onClose={closeMealGroupMenu}
          title={selectedMealGroup?.mealName || t('food.mealGroup.mealOptions')}
          subtitle={t('food.actions.mealMenuSubtitle')}
          items={mealGroupMenuItems}
        />

        <MealInsightsModal
          visible={isMealGroupInsightsVisible ? selectedMealGroup !== null : false}
          onClose={closeGroupInsights}
          mealType={selectedMealGroup?.entries[0]?.log.type || 'breakfast'}
          isLoading={isMealGroupInsightsLoading}
          onSubmit={handleSubmitMealGroupInsights}
        />

        <MealGroupDetailsModal
          visible={isMealGroupDetailsVisible}
          onClose={closeMealGroupDetails}
          onSaved={refresh}
          mealName={mealGroupForDetails?.mealName ?? ''}
          entries={mealGroupForDetails?.entries ?? []}
          totalNutrients={
            mealGroupForDetails?.totalNutrients ?? {
              calories: 0,
              protein: 0,
              carbs: 0,
              fat: 0,
            }
          }
        />

        <DiaryActionPanels
          request={actionRequest}
          selectedDate={selectedDate}
          onClose={() => setActionRequest(null)}
          onDone={finishActionRequest}
          refresh={refresh}
        />
        {showConfetti ? <ConfettiOverlay pose="eating" /> : null}
      </AreaLockGate>
    </MasterLayout>
  );
}
