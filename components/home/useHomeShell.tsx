import * as ExpoLinking from 'expo-linking';
import { useRootNavigationState, useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { createElement, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform, Pressable, Text, View } from 'react-native';

import { useHasCamera } from '@/components/CameraView';
import { useCoach } from '@/components/CoachContext';
import { DailySummaryBottomMenu } from '@/components/DailySummaryBottomMenu';
import { reconcileHomeActions } from '@/components/home/homeActions';
import { AddFoodModal } from '@/components/modals/AddFoodModal';
import CreateCustomFoodModal from '@/components/modals/CreateCustomFoodModal';
import { FoodMealDetailsModal } from '@/components/modals/FoodMealDetailsModal';
import { FoodSearchModal } from '@/components/modals/FoodSearchModal';
import GoalsManagementModal from '@/components/modals/GoalsManagementModal';
import { LogCardioModal } from '@/components/modals/LogCardioModal';
import MyMealsModal from '@/components/modals/MyMealsModal';
import { NotificationsModal } from '@/components/modals/NotificationsModal';
import { type NutritionGoals, NutritionGoalsModal } from '@/components/modals/NutritionGoalsModal';
import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';
import PastWorkoutsHistoryModal from '@/components/modals/PastWorkoutsHistoryModal';
import { UserMenuModal } from '@/components/modals/UserMenuModal';
import { AddFoodSheetModals } from '@/components/nutrition/AddFoodSheetModals';
import { Sticker } from '@/components/skin/Sticker';
import { AnimatedContent } from '@/components/theme/AnimatedContent';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { type HomeActionKey } from '@/constants/homeActions';
import { isStaticExport } from '@/constants/platform';
import { type HomeSummaryCard } from '@/constants/settings';
import { type TrackingFocus, tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { type CameraMode, useSmartCamera } from '@/context/SmartCameraContext';
import { type MealType } from '@/database/models';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { useAddFoodSheet } from '@/hooks/useAddFoodSheet';
import { useAvailableHomeActions } from '@/hooks/useAvailableHomeActions';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useDailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useDefaultNutritionGoals } from '@/hooks/useDefaultNutritionGoals';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useEmpiricalTDEE } from '@/hooks/useEmpiricalTDEE';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useNutritionLogs, type UseNutritionLogsResultRecentLogs } from '@/hooks/useNutritionLogs';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useUser } from '@/hooks/useUser';
import { useWorkoutHistory } from '@/hooks/useWorkoutHistory';
import { refreshDailyStepsIfStale } from '@/services/dailyStepsRefresh';
import { isProduction } from '@/utils/app';
import { getAvatarStickerTone } from '@/utils/avatarColorUtils';
import { getAvatarDisplayProps } from '@/utils/avatarUtils';
import { localCalendarDayDate } from '@/utils/calendarDate';
import { runEntryOnboardingRedirect } from '@/utils/entryOnboardingRedirect';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { nutritionGoalsToInput, nutritionGoalToInitialValues } from '@/utils/nutritionGoals';
import { isPlated } from '@/utils/skin';

declare global {
  var __PENDING_WIDGET_ACTION: string | undefined;
}

function drainPendingWidgetAction(
  openCamera: (opts: { mode: CameraMode; showBarcodeTextSearch?: boolean }) => void
) {
  const action = global.__PENDING_WIDGET_ACTION;
  if (!action) {
    return;
  }

  global.__PENDING_WIDGET_ACTION = undefined;
  if (action === 'open-camera') {
    openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true });
  }
}

const SHOW_NOTIFICATIONS = false;

const GOALS_MANAGEMENT_TAB = {
  FITNESS: 'fitness',
  NUTRITION: 'nutrition',
} as const;

type GoalsManagementTab = (typeof GOALS_MANAGEMENT_TAB)[keyof typeof GOALS_MANAGEMENT_TAB];

export type RecentFoodLogEntry = UseNutritionLogsResultRecentLogs['recentNutritionLogs'][number];

export type HomeBodyProps = {
  today: Date;
  currentTdee: number;
  dailySummary: ReturnType<typeof useDailyNutritionSummary>;
  intuitiveEatingMode: boolean;
  nutritionDisplay: string;
  homeSummaryCard: HomeSummaryCard;
  homeActions: readonly HomeActionKey[];
  showHomeSteps: boolean;
  showStartWorkoutLink: boolean;
  recentNutritionLogs: UseNutritionLogsResultRecentLogs['recentNutritionLogs'];
  isLoadingRecentFoods: boolean;
  recentWorkouts: ReturnType<typeof useWorkoutHistory>['workouts'];
  isLoadingRecentWorkouts: boolean;
  homeActionHandlers: Record<HomeActionKey, () => void>;
  onOpenDailySummaryMenu: () => void;
  onOpenNutritionGoals: () => void;
  onOpenFitnessGoalsManagement: () => void;
  onOpenAddFood: () => void;
  onSeeAllFoods: () => void;
  onSelectFoodEntry: (entry: RecentFoodLogEntry) => void;
  onOpenWorkoutHistory: () => void;
  onStartWorkout: () => void;
  onSelectWorkout: (workoutId: string) => void;
};

export type HomeShell = {
  widgetCameraLaunch: boolean;
  showConfetti: boolean;
  header: ReactNode;
  modals: ReactNode;
  bodyProps: HomeBodyProps;
};

export function useHomeShell(focus: TrackingFocus): HomeShell {
  const [widgetCameraLaunch] = useState(() => global.__PENDING_WIDGET_ACTION === 'open-camera');
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { user: dbUser, isLoading: isLoadingUser } = useUser();
  const { defaults: nutritionGoalsDefaults, planData } = useDefaultNutritionGoals();
  const { tdee: currentTdee } = useEmpiricalTDEE({
    fallbackValue: planData?.tdee ?? nutritionGoalsDefaults.totalCalories,
  });
  const {
    isAiConfigured,
    isAiMealPhotoEnabled,
    intuitiveEatingMode,
    nutritionDisplay,
    homeSummaryCard,
    homeActions,
    showHomeSteps,
  } = useSettings();
  const { openCamera } = useSmartCamera();
  const hasCamera = useHasCamera();
  const availableHomeActions = useAvailableHomeActions();
  const showStartWorkoutLink = !reconcileHomeActions(
    homeActions,
    availableHomeActions,
    focus
  ).includes('start_workout');
  const { openCoach } = useCoach();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();

  const navigationState = useRootNavigationState();

  const todayStartMs = useLocalToday();
  const today = useMemo(() => localCalendarDayDate(new Date(todayStartMs)), [todayStartMs]);

  const showNutrition = tracksNutrition(focus);
  const showWorkouts = tracksWorkouts(focus);

  const needsDailyNutrition =
    showNutrition &&
    (focus === 'nutrition' || homeSummaryCard !== 'weekly_streak' || showHomeSteps);
  const dailySummary = useDailyNutritionSummary({ date: today, visible: needsDailyNutrition });
  const currentNutritionGoal = dailySummary.nutritionGoal;

  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    const appSub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') {
        return;
      }

      void refreshDailyStepsIfStale();

      // Drain pending widget action set by redirectSystemPath when Android
      // recreates the activity while the JS process is still alive (the
      // cold-start useEffect won't re-run because its deps haven't changed).
      drainPendingWidgetAction(openCamera);
    });

    return () => appSub.remove();
  }, [openCamera]);

  const {
    recentNutritionLogs,
    isLoading: isLoadingRecentFoods,
    refresh: refreshRecentNutritionLogs,
  } = useNutritionLogs({
    mode: 'recent-logs',
    date: today,
    visible: showNutrition,
  });

  const [isUserMenuVisible, setIsUserMenuVisible] = useState(false);
  const [isNotificationsVisible, setIsNotificationsVisible] = useState(false);
  const [isWorkoutHistoryVisible, setIsWorkoutHistoryVisible] = useState(false);
  const [isAddFoodVisible, setIsAddFoodVisible] = useState(false);
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | undefined>(undefined);
  const [isNutritionGoalsVisible, setIsNutritionGoalsVisible] = useState(false);
  const [isEditCurrentGoalVisible, setIsEditCurrentGoalVisible] = useState(false);
  const [isFoodSearchVisible, setIsFoodSearchVisible] = useState(false);
  const [foodSearchInitialTab, setFoodSearchInitialTab] = useState<
    'all' | 'myFoods' | 'openfood' | 'usda' | 'meals'
  >('all');
  const [isCreateCustomFoodVisible, setIsCreateCustomFoodVisible] = useState(false);
  const [createFoodName, setCreateFoodName] = useState<string>();
  const [isMyMealsVisible, setIsMyMealsVisible] = useState(false);
  const [isLogCardioVisible, setIsLogCardioVisible] = useState(false);
  const [isDailySummaryMenuVisible, setIsDailySummaryMenuVisible] = useState(false);
  const [isGoalsManagementModalVisible, setIsGoalsManagementModalVisible] = useState(false);
  const [goalsManagementTab, setGoalsManagementTab] = useState<GoalsManagementTab>('nutrition');
  const [selectedMealType, setSelectedMealType] = useState<MealType | undefined>(undefined);
  const [addFoodMealType, setAddFoodMealType] = useState<MealType | undefined>(undefined);
  const reopenAddFood = useCallback((mealType: MealType) => {
    setAddFoodMealType(mealType);
    setIsAddFoodVisible(true);
  }, []);
  const addFoodSheet = useAddFoodSheet(isAddFoodVisible, reopenAddFood);
  const [selectedLogEntry, setSelectedLogEntry] = useState<{
    log: RecentFoodLogEntry['log'];
    food: RecentFoodLogEntry['food'];
    nutrients: RecentFoodLogEntry['nutrients'];
    gramWeight: number;
    displayName: string;
    mealType: MealType;
  } | null>(null);

  const locale = i18n.resolvedLanguage ?? i18n.language;
  const headerDate = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'short', day: 'numeric' }).format(
        today
      ),
    [locale, today]
  );
  const avatar = dbUser?.avatarIcon
    ? getAvatarDisplayProps(theme, dbUser.avatarIcon, dbUser.avatarColor)
    : null;

  const { workouts: recentWorkouts, isLoading: isLoadingRecentWorkouts } = useWorkoutHistory({
    initialLimit: 2,
    groupByMonth: false,
    visible: showWorkouts,
    skipPRDetection: true,
  });

  const handleCloseUserMenu = useCallback(() => setIsUserMenuVisible(false), []);
  const handleCloseNotifications = useCallback(() => setIsNotificationsVisible(false), []);
  const handleCloseWorkoutHistory = useCallback(() => setIsWorkoutHistoryVisible(false), []);
  const handleCloseAddFood = useCallback(() => setIsAddFoodVisible(false), []);
  const openAddFood = useCallback(() => {
    setAddFoodMealType(undefined);
    setIsAddFoodVisible(true);
  }, []);
  const handleCloseNutritionGoals = useCallback(() => setIsNutritionGoalsVisible(false), []);
  const handleCloseEditCurrentGoal = useCallback(() => setIsEditCurrentGoalVisible(false), []);
  const handleCloseFoodSearch = useCallback(() => {
    setIsFoodSearchVisible(false);
    addFoodSheet.returnToSheet();
  }, [addFoodSheet]);
  const handleCloseMyMeals = useCallback(() => setIsMyMealsVisible(false), []);
  const handleCloseDailySummaryMenu = useCallback(() => setIsDailySummaryMenuVisible(false), []);
  const handleCloseGoalsManagement = useCallback(() => setIsGoalsManagementModalVisible(false), []);
  const handleCloseCreateCustomFood = useCallback(() => {
    setIsCreateCustomFoodVisible(false);
    addFoodSheet.returnToSheet();
  }, [addFoodSheet]);
  const handleCloseWorkoutDetail = useCallback(() => setSelectedWorkoutId(undefined), []);

  const handleOpenGoalsManagement = useCallback((tab: GoalsManagementTab) => {
    setGoalsManagementTab(tab);
    setIsGoalsManagementModalVisible(true);
  }, []);

  const handleOpenNutritionGoalsManagement = useCallback(() => {
    handleOpenGoalsManagement(GOALS_MANAGEMENT_TAB.NUTRITION);
  }, [handleOpenGoalsManagement]);

  const handleOpenFitnessGoalsManagement = useCallback(() => {
    handleOpenGoalsManagement(GOALS_MANAGEMENT_TAB.FITNESS);
  }, [handleOpenGoalsManagement]);

  const homeActionHandlers: Record<HomeActionKey, () => void> = useMemo(
    () => ({
      start_workout: () => router.navigate('/app/workout/workouts'),
      track_food: openAddFood,
      scan_barcode: () => openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true }),
      ai_photo: () => openCamera({ mode: 'ai-meal-photo' }),
      my_meals: () => setIsMyMealsVisible(true),
      add_note: () => router.navigate({ pathname: '/app/notes', params: { create: '1' } }),
      log_cardio: () => setIsLogCardioVisible(true),
    }),
    [router, openCamera, openAddFood]
  );

  const handleAiCameraPress = useCallback(
    (mealType: MealType) => {
      openCamera({ mode: 'ai-meal-photo', mealType });
    },
    [openCamera]
  );

  const handleScanBarcodePress = useCallback(
    (mealType: MealType) => {
      openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true, mealType });
    },
    [openCamera]
  );

  const handleSearchFoodPress = useCallback((mealType: MealType) => {
    setSelectedMealType(mealType);
    setFoodSearchInitialTab('all');
    setIsFoodSearchVisible(true);
  }, []);

  const handleCreateCustomFoodPress = useCallback((mealType: MealType) => {
    setSelectedMealType(mealType);
    setCreateFoodName(undefined);
    setIsCreateCustomFoodVisible(true);
  }, []);

  const handleTrackCustomMealPress = useCallback((mealType: MealType) => {
    setSelectedMealType(mealType);
    setFoodSearchInitialTab('meals');
    setIsFoodSearchVisible(true);
  }, []);

  const handleSaveNutritionGoals = useCallback(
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

  const handleFoodSearchCreatePress = useCallback((name?: string) => {
    setCreateFoodName(name);
    setIsFoodSearchVisible(false);
    setIsCreateCustomFoodVisible(true);
  }, []);

  const handleFoodSearchBarcodePress = useCallback(() => {
    addFoodSheet.stayClosed();
    setIsFoodSearchVisible(false);
    openCamera({ mode: 'barcode-scan', mealType: selectedMealType, showBarcodeTextSearch: true });
  }, [addFoodSheet, openCamera, selectedMealType]);

  const handleSelectFoodEntry = useCallback((entry: RecentFoodLogEntry) => {
    setSelectedLogEntry({
      log: entry.log,
      food: entry.food,
      nutrients: entry.nutrients,
      gramWeight: entry.gramWeight,
      displayName: entry.displayName,
      mealType: entry.log.type,
    });
  }, []);

  const handleOpenDailySummaryMenu = useCallback(() => setIsDailySummaryMenuVisible(true), []);
  const handleOpenNutritionGoals = useCallback(() => setIsNutritionGoalsVisible(true), []);
  const handleOpenWorkoutHistory = useCallback(() => setIsWorkoutHistoryVisible(true), []);
  const handleSeeAllFoods = useCallback(() => router.navigate('/app/nutrition/food'), [router]);
  const handleStartWorkout = useCallback(() => router.navigate('/app/workout/workouts'), [router]);

  useEffect(() => {
    if (!navigationState?.key) {
      return;
    }

    drainPendingWidgetAction(openCamera);
  }, [navigationState?.key, openCamera]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !navigationState?.key) {
      return;
    }

    inBackground(
      runEntryOnboardingRedirect(router, 'app.index.web', '/app').then((redirected) => {
        if (redirected === false) {
          triggerConfetti(ConfettiActivity.ONBOARDING_CONFIRMED);
        }
      }),
      'HomeScreen.runEntryOnboardingRedirect'
    );
  }, [navigationState?.key, router, triggerConfetti]);

  useEffect(() => {
    const handleUrl = ({ url }: { url: string }) => {
      const { queryParams } = ExpoLinking.parse(url);
      if (queryParams?.action === 'open-camera') {
        openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true });
      } else if (queryParams?.action === 'open-nutrition') {
        router.navigate('/app/nutrition/food');
      }
    };

    const subscription = ExpoLinking.addEventListener('url', handleUrl);
    return () => subscription.remove();
  }, [openCamera, router]);

  const foodLogCallbacks = {
    onLogged: () => {
      if (showNutrition) {
        inBackground(refreshRecentNutritionLogs(), 'HomeScreen.refreshRecentNutritionLogs');
        inBackground(dailySummary.refresh(), 'HomeScreen.refreshDailySummary');
      }
    },
    onFirstNutritionLog: () => triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG),
  };

  const header = (
    <View className="flex-row items-center gap-3 px-4 py-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.accountMenu')}
        className="active:opacity-70"
        onPress={() => setIsUserMenuVisible(true)}
        testID="home-account-menu"
      >
        {isLoadingUser ? (
          <SkeletonLoader width={44} height={44} borderRadius={22} />
        ) : (
          <>
            {plated ? (
              <Sticker size={44} tone={getAvatarStickerTone(dbUser?.avatarColor)} tilt={-4}>
                {(ink) =>
                  avatar ? (
                    createElement(avatar.IconComponent, { size: theme.iconSize.lg, color: ink })
                  ) : (
                    <Text style={[displayFont, { color: ink, fontSize: 20 }]}>
                      {dbUser?.fullName?.charAt(0).toUpperCase() || 'G'}
                    </Text>
                  )
                }
              </Sticker>
            ) : null}
            {!plated ? (
              <AnimatedContent>
                <View
                  className="h-11 w-11 items-center justify-center overflow-hidden rounded-full border"
                  style={{
                    borderColor: avatar ? avatar.color : theme.colors.accent.primary,
                    backgroundColor: avatar
                      ? avatar.backgroundColor
                      : theme.colors.background.imageLight,
                  }}
                >
                  {avatar ? (
                    createElement(avatar.IconComponent, {
                      size: theme.iconSize.lg,
                      color: avatar.color,
                    })
                  ) : (
                    <Text className="text-base font-semibold text-text-primary">
                      {dbUser?.fullName?.charAt(0).toUpperCase() || 'G'}
                    </Text>
                  )}
                </View>
              </AnimatedContent>
            ) : null}
          </>
        )}
      </Pressable>
      <Text
        accessibilityRole="header"
        className={`min-w-0 flex-1 text-right ${plated ? 'text-base text-text-secondary' : 'text-2xl font-bold text-text-primary'}`}
        style={plated ? displayFont : null}
        numberOfLines={1}
      >
        {headerDate}
      </Text>
      {SHOW_NOTIFICATIONS ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.notifications')}
          className="relative rounded-full bg-bg-tint p-3"
          onPress={() => setIsNotificationsVisible(true)}
        >
          <Bell size={theme.iconSize.md} color={theme.colors.text.primary} />
          <View
            className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: theme.colors.status.notificationBadge }}
          />
        </Pressable>
      ) : null}
    </View>
  );

  const modals = (
    <>
      <UserMenuModal
        visible={isUserMenuVisible}
        onClose={handleCloseUserMenu}
        user={{
          name: dbUser?.fullName || 'Guest',
          avatarIcon: dbUser?.avatarIcon,
          avatarColor: dbUser?.avatarColor,
        }}
        onCoachPress={openCoach}
        onCyclePress={() => router.navigate('/app/cycle')}
        {...(!isProduction() && {
          onDebugMenuPress: () => router.navigate('/app/test/debug'),
          onDebugShortcutsPress: () => router.navigate('/app/test/debug-shortcuts'),
        })}
      />

      <NotificationsModal
        visible={isNotificationsVisible}
        onClose={handleCloseNotifications}
        onClearAll={() => {
          console.log('Clear all notifications');
        }}
      />

      <PastWorkoutsHistoryModal
        visible={isWorkoutHistoryVisible}
        onClose={handleCloseWorkoutHistory}
      />

      <PastWorkoutDetailModal
        visible={!!selectedWorkoutId}
        onClose={handleCloseWorkoutDetail}
        workoutId={selectedWorkoutId || ''}
      />

      <AddFoodModal
        visible={isAddFoodVisible}
        onClose={handleCloseAddFood}
        onAiCameraPress={hasCamera && isAiMealPhotoEnabled ? handleAiCameraPress : undefined}
        onScanBarcodePress={hasCamera ? handleScanBarcodePress : undefined}
        preselectedMealType={addFoodMealType}
        onSearchFoodPress={addFoodSheet.withReturn(handleSearchFoodPress)}
        onCreateCustomFoodPress={addFoodSheet.withReturn(handleCreateCustomFoodPress)}
        onTrackCustomMealPress={addFoodSheet.withReturn(handleTrackCustomMealPress)}
        {...addFoodSheet.rows}
        favorites={{
          ...foodLogCallbacks,
          onFavoriteMealPress: addFoodSheet.openFavoriteMeal,
        }}
        isAiEnabled={isAiConfigured}
      />

      <AddFoodSheetModals
        sheet={addFoodSheet}
        {...foodLogCallbacks}
        onFirstMealCreated={() => triggerConfetti(ConfettiActivity.FIRST_MEAL_CREATED)}
      />

      <NutritionGoalsModal
        visible={isNutritionGoalsVisible}
        onClose={handleCloseNutritionGoals}
        onSave={handleSaveNutritionGoals}
        initialGoals={nutritionGoalsDefaults}
      />

      <NutritionGoalsModal
        visible={isEditCurrentGoalVisible}
        onClose={handleCloseEditCurrentGoal}
        onSave={handleSaveCurrentNutritionGoal}
        initialGoals={
          currentNutritionGoal
            ? nutritionGoalToInitialValues(currentNutritionGoal)
            : nutritionGoalsDefaults
        }
        isEditing={true}
      />

      <FoodSearchModal
        visible={isFoodSearchVisible}
        onClose={handleCloseFoodSearch}
        mealType={selectedMealType}
        initialTab={foodSearchInitialTab}
        onCreatePress={handleFoodSearchCreatePress}
        onBarcodeScanPress={hasCamera ? handleFoodSearchBarcodePress : undefined}
        onFoodTracked={addFoodSheet.stayClosed}
        onFirstNutritionLog={() => triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG)}
        isAiEnabled={isAiConfigured}
      />

      {isLogCardioVisible ? (
        <LogCardioModal visible={isLogCardioVisible} onClose={() => setIsLogCardioVisible(false)} />
      ) : null}

      <MyMealsModal visible={isMyMealsVisible} onClose={handleCloseMyMeals} />

      <DailySummaryBottomMenu
        visible={isDailySummaryMenuVisible}
        onClose={handleCloseDailySummaryMenu}
        onEditCurrentGoalPress={() => setIsEditCurrentGoalVisible(true)}
        onGoalsManagementPress={handleOpenNutritionGoalsManagement}
        showEditCurrentGoal={currentNutritionGoal != null}
      />

      <GoalsManagementModal
        visible={isGoalsManagementModalVisible}
        onClose={handleCloseGoalsManagement}
        tab={goalsManagementTab}
      />

      <CreateCustomFoodModal
        visible={isCreateCustomFoodVisible}
        trackFoodAfterSave={true}
        onSave={addFoodSheet.stayClosed}
        onClose={handleCloseCreateCustomFood}
        isAiEnabled={isAiConfigured}
        initialName={createFoodName}
        initialMealType={selectedMealType}
      />

      <FoodMealDetailsModal
        visible={selectedLogEntry !== null}
        onClose={() => setSelectedLogEntry(null)}
        onSaved={() => {
          void refreshRecentNutritionLogs();
          void dailySummary.refresh();
        }}
        entry={selectedLogEntry}
      />
    </>
  );

  const bodyProps: HomeBodyProps = {
    today,
    currentTdee,
    dailySummary,
    intuitiveEatingMode,
    nutritionDisplay,
    homeSummaryCard,
    homeActions,
    showHomeSteps,
    showStartWorkoutLink,
    recentNutritionLogs,
    isLoadingRecentFoods,
    recentWorkouts,
    isLoadingRecentWorkouts,
    homeActionHandlers,
    onOpenDailySummaryMenu: handleOpenDailySummaryMenu,
    onOpenNutritionGoals: handleOpenNutritionGoals,
    onOpenFitnessGoalsManagement: handleOpenFitnessGoalsManagement,
    onOpenAddFood: openAddFood,
    onSeeAllFoods: handleSeeAllFoods,
    onSelectFoodEntry: handleSelectFoodEntry,
    onOpenWorkoutHistory: handleOpenWorkoutHistory,
    onStartWorkout: handleStartWorkout,
    onSelectWorkout: setSelectedWorkoutId,
  };

  return {
    widgetCameraLaunch,
    showConfetti,
    header,
    modals,
    bodyProps,
  };
}
