import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle2, ChevronLeft, Circle } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import {
  ComebackDeficitOffer,
  isDeficitOfferDue,
} from '@/components/comeback/ComebackDeficitOffer';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import AddUserMetricEntryModal from '@/components/modals/AddUserMetricEntryModal';
import { CheckinDetailsModal } from '@/components/modals/CheckinDetailsModal';
import CreateWorkoutModal from '@/components/modals/CreateWorkoutModal';
import GoalsManagementModal from '@/components/modals/GoalsManagementModal';
import { NutritionGoalsModal } from '@/components/modals/NutritionGoalsModal';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { ListRow } from '@/components/theme/ListRow';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { TextButton } from '@/components/theme/TextButton';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { WeekdayChoiceChips } from '@/components/WeekdayChoiceChips';
import { AdaptiveComebackReview } from '@/components/weeklyReview/AdaptiveComebackReview';
import { ComebackCheckinPrompt } from '@/components/weeklyReview/ComebackCheckinPrompt';
import { NutritionReviewSection } from '@/components/weeklyReview/NutritionReviewSection';
import { TargetsEditorSheet } from '@/components/weeklyReview/TargetsEditorSheet';
import { historyLabelKeys } from '@/components/weeklyReview/trainingDecisionCopy';
import { TrainingReviewSection } from '@/components/weeklyReview/TrainingReviewSection';
import { WeeklyReviewWelcome } from '@/components/weeklyReview/WeeklyReviewWelcome';
import { SETTINGS } from '@/constants/settingDefinitions';
import { tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { ComebackProgressService } from '@/database/services/ComebackProgressService';
import { ComebackService } from '@/database/services/ComebackService';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { type NutritionTargets } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { WeeklyReviewService } from '@/database/services/WeeklyReviewService';
import { useComebackState } from '@/hooks/useComebackState';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useWeeklyReviewOverview } from '@/hooks/useWeeklyReviewOverview';
import { NutritionNotificationService } from '@/services/NutritionNotificationService';
import { recordPositiveMoment } from '@/services/reviewPrompt';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import type { ComebackFeel } from '@/utils/comeback/comebackState';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { nutritionGoalsToInput, nutritionGoalToInitialValues } from '@/utils/nutritionGoals';
import type { TrainingDecision } from '@/utils/trainingWeekDecision';
import { hasWeeklyActivity, shouldShowWeeklyReviewWelcome } from '@/utils/weeklyReviewEmptyState';

const LEGACY_HISTORY_PREVIEW = 4;

const WEEKLY_REVIEW_LOCK_AREAS = ['workout', 'nutrition'] as const;

type ReviewPanel =
  | { kind: 'editTargets' }
  | { kind: 'editGoal' }
  | { kind: 'editRules' }
  | { kind: 'fitnessGoals' }
  | { kind: 'logWeight'; day: number }
  | { kind: 'legacyCheckin'; id: string };

function linkedPanel(checkinId: string | undefined): ReviewPanel | null {
  return checkinId ? { kind: 'legacyCheckin', id: checkinId } : null;
}

export default function WeeklyReviewScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { trackingFocus } = useSettings();
  const showTraining = tracksWorkouts(trackingFocus);
  const showNutrition = tracksNutrition(trackingFocus);
  const { formatInteger } = useFormatAppNumber();
  const router = useRouter();
  const isFocused = useIsFocused();
  const params = useLocalSearchParams<{
    reviewId?: string;
    checkinId?: string;
    reviewDay?: string;
  }>();
  const paramsDeps = [params.reviewId, params.reviewDay, params.checkinId];
  const [selectedReview, setSelectedReview] = useKeyedState<string | undefined>(
    () => params.reviewId,
    paramsDeps
  );
  const [requestedDay, setRequestedDay] = useKeyedState(() => params.reviewDay, paramsDeps);
  const { data, legacy, loadError, isRetrying, reload, retry } = useWeeklyReviewOverview(
    selectedReview,
    requestedDay
  );
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const reviewMomentCountedRef = useRef(false);
  const comeback = useComebackState();
  const [panel, setPanel] = useKeyedState<ReviewPanel | null>(
    (previous) => linkedPanel(params.checkinId) ?? previous?.value ?? null,
    paramsDeps
  );
  const closePanel = () => setPanel(null);
  const [reminder, setReminder] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [welcomeSeen, setWelcomeSeen] = useState<boolean | null>(null);
  useEffect(() => {
    SettingsService.get(SETTINGS.notificationsWeeklyReview)
      .then(setReminder)
      .catch(() => setReminder(false));
    SettingsService.get(SETTINGS.weeklyReviewWelcomeSeen)
      .then(setWelcomeSeen)
      .catch(() => setWelcomeSeen(true));
  }, []);
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const formatDate = (value: number) =>
    new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(value);
  const decide = async (input: Parameters<typeof WeeklyReviewService.decide>[0]) => {
    const result = await WeeklyReviewService.decide(input);
    if (!reviewMomentCountedRef.current) {
      reviewMomentCountedRef.current = true;
      setTimeout(() => void recordPositiveMoment('weeklyReviewDecided'), 1500);
    }

    return result;
  };

  const run = async (work: () => Promise<unknown>, afterSuccess?: () => void) => {
    if (busy) {
      return;
    }

    setBusy(true);
    setError(false);
    try {
      await work();
      afterSuccess?.();
      await reload();
    } catch (failure) {
      handleError(failure, 'WeeklyReviewScreen.save', { showSnackbar: false });
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const apply = (edited?: NutritionTargets) => {
    const goal = data?.goal;
    const recommendation = data?.nutrition;
    if (!data || !goal || !recommendation) {
      return;
    }

    void run(
      () =>
        decide({
          period: data.period,
          goalId: goal.id,
          section: 'nutrition',
          decision: 'apply',
          recommendation,
          accepted: edited ?? recommendation.targets,
        }),
      closePanel
    );
  };

  const keep = () => {
    const goal = data?.goal;
    if (!data || !goal) {
      return;
    }

    void run(
      () =>
        decide({
          period: data.period,
          goalId: goal.id,
          section: 'nutrition',
          decision: 'keep',
          recommendation: data.nutrition ?? undefined,
          accepted: data.current ?? undefined,
        }),
      closePanel
    );
  };

  const reviewTraining = (decision: TrainingDecision) =>
    data &&
    run(() =>
      decide({
        period: data.period,
        goalId: data.goal?.id,
        section: 'training',
        training: { decision, ...data.training.proposal },
      })
    );

  const answerComebackCheckin = (week: 2 | 4, feel: ComebackFeel) =>
    data &&
    run(async () => {
      await decide({
        period: data.period,
        goalId: data.goal?.id,
        section: 'training',
        training: {
          decision: 'progress',
          recommended: 'progress',
          reasons: [{ code: 'comeback' }],
          goals: [],
        },
      });
      await ComebackService.answerCheckpoint(week, feel);
    });

  const changeConsistencyGoal = (sessionsPerWeek: number) =>
    run(() =>
      ExerciseGoalService.saveGoal({
        goalType: 'consistency',
        targetSessionsPerWeek: sessionsPerWeek,
      })
    );

  const switchWeekly = () =>
    data?.goal &&
    run(() => NutritionGoalService.updateGoal(data.goal!.id, { targetMode: 'weekly' }));

  const changeWeekday = async (day: number) => {
    setError(false);
    try {
      await SettingsService.set(SETTINGS.reviewWeekday, day);
      await NutritionNotificationService.scheduleWeeklyReviewNotification();
      await reload();
    } catch (failure) {
      handleError(failure, 'WeeklyReviewScreen.changeWeekday', { showSnackbar: false });
      setError(true);
    }
  };

  const toggleReminder = async (value: boolean) => {
    setReminder(value);
    try {
      await SettingsService.set(SETTINGS.notificationsWeeklyReview, value);
      await NutritionNotificationService.scheduleWeeklyReviewNotification();
    } catch (failure) {
      handleError(failure, 'WeeklyReviewScreen.toggleReminder', { showSnackbar: false });
      setReminder(!value);
      setError(true);
    }
  };

  const openEditor = () => {
    if (!data?.nutrition) {
      return;
    }

    setError(false);
    setPanel({ kind: 'editTargets' });
  };

  const progress = [
    ...(showTraining
      ? [
          {
            key: 'training',
            label: t('weeklyReview.training'),
            done: !!data?.training.reviewedAt || !data?.activity.everWorkout,
          },
        ]
      : []),
    ...(showNutrition
      ? [
          {
            key: 'nutrition',
            label: t('weeklyReview.nutrition'),
            done: !data || data.intuitive || !data.goal || !!data.review?.nutritionReviewedAt,
          },
        ]
      : []),
  ];

  const viewingLatest = !selectedReview && !requestedDay;
  const reviewable = !!data && hasWeeklyActivity(data.activity, trackingFocus);
  const dismissWelcome = () => {
    setWelcomeSeen(true);
    SettingsService.set(SETTINGS.weeklyReviewWelcomeSeen, true).catch(() => {});
  };

  const renderPanel = (open: ReviewPanel): ReactNode => {
    switch (open.kind) {
      case 'editGoal':
        return data?.goal ? (
          <NutritionGoalsModal
            visible
            initialGoals={{ ...nutritionGoalToInitialValues(data.goal), ...data.current }}
            onClose={closePanel}
            onSave={async (goals) => {
              await NutritionGoalService.saveGoals(nutritionGoalsToInput(goals));
              closePanel();
              await reload();
            }}
          />
        ) : null;
      case 'legacyCheckin':
        return (
          <CheckinDetailsModal
            visible
            checkinId={open.id}
            onClose={() => {
              closePanel();
              inBackground(reload(), 'WeeklyReviewScreen.reload');
            }}
          />
        );
      case 'editTargets':
        return data?.nutrition ? (
          <TargetsEditorSheet
            initial={data.nutrition.targets}
            busy={busy}
            saveFailed={error}
            onApply={apply}
            onClose={closePanel}
          />
        ) : null;
      case 'logWeight':
        return (
          <AddUserMetricEntryModal
            visible
            initialDate={new Date(open.day)}
            onClose={closePanel}
            onSave={reload}
          />
        );
      case 'fitnessGoals':
        return (
          <GoalsManagementModal
            visible
            tab="fitness"
            onClose={() => {
              closePanel();
              inBackground(reload(), 'WeeklyReviewScreen.reload');
            }}
          />
        );
      case 'editRules':
        return data?.training.next ? (
          <CreateWorkoutModal
            visible
            templateId={data.training.next.template.id}
            onClose={() => {
              closePanel();
              inBackground(reload(), 'WeeklyReviewScreen.reload');
            }}
          />
        ) : null;
    }
  };

  // One modal at a time: sibling modals break presentation on iOS (see docs/FIXES.md).
  let modal: ReactNode = null;
  if (
    isFocused &&
    data &&
    welcomeSeen !== null &&
    shouldShowWeeklyReviewWelcome({
      seen: welcomeSeen,
      activity: data.activity,
      viewingLatest,
      focus: trackingFocus,
    })
  ) {
    modal = (
      <WeeklyReviewWelcome
        weekdayLabel={new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(data.period.next)}
        onClose={dismissWelcome}
      />
    );
  } else if (panel) {
    modal = renderPanel(panel);
  }

  return (
    <MasterLayout>
      <ScreenHeader
        title={t('weeklyReview.title')}
        destination="checkin"
        lockArea={WEEKLY_REVIEW_LOCK_AREAS}
        subtitle={
          data
            ? t('weeklyReview.period', {
                start: formatDate(data.period.start),
                end: formatDate(data.period.end - 1),
              })
            : undefined
        }
      />
      <AreaLockGate area={WEEKLY_REVIEW_LOCK_AREAS}>
        <KeyboardAwareScrollView
          bottomOffset={16}
          contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="gap-5" testID="weekly-review">
            {data ? (
              <Text className="text-xs text-text-tertiary">{t('weeklyReview.periodHint')}</Text>
            ) : null}
            {viewingLatest ? null : (
              <Chip
                variant="solid"
                role="button"
                icon={ChevronLeft}
                label={t('weeklyReview.latest')}
                onPress={() => {
                  setSelectedReview(undefined);
                  setRequestedDay(undefined);
                }}
              />
            )}
            {!data && !loadError ? <ActivityIndicator color={theme.colors.accent.primary} /> : null}
            {error || loadError ? (
              <SkinBox
                tone="error"
                className="gap-3 rounded-card border border-status-error bg-bg-card p-4"
              >
                <Text accessibilityRole="alert" className="text-sm text-status-error">
                  {t(error ? 'weeklyReview.error' : 'errors.somethingWentWrong')}
                </Text>
                <Button
                  label={t('common.tryAgain')}
                  variant="outline"
                  loading={isRetrying}
                  onPress={() => {
                    setError(false);
                    inBackground(retry(), 'WeeklyReviewScreen.retry');
                  }}
                />
              </SkinBox>
            ) : null}
            {data ? (
              <>
                {reviewable ? (
                  <View
                    className="flex-row flex-wrap items-center gap-x-4 gap-y-1"
                    accessibilityRole="summary"
                  >
                    {progress.map((half) => (
                      <View key={half.key} className="flex-row items-center gap-1.5">
                        {half.done ? (
                          <CheckCircle2
                            size={theme.iconSize.sm}
                            color={theme.colors.accent.primary}
                          />
                        ) : (
                          <Circle size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
                        )}
                        <Text
                          className={`text-sm ${half.done ? 'font-semibold text-text-primary' : 'text-text-secondary'}`}
                        >
                          {t(
                            half.done
                              ? 'weeklyReview.halfStatus.done'
                              : 'weeklyReview.halfStatus.open',
                            { half: half.label }
                          )}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {!reviewable && viewingLatest && !data.reviews.length ? (
                  <Text className="text-sm text-text-secondary" testID="review-first-date">
                    {t('weeklyReview.empty.firstReviewOn', {
                      date: new Intl.DateTimeFormat(locale, {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                      }).format(data.period.next),
                    })}
                  </Text>
                ) : null}

                {data.comebackReview && data.comebackStartedAt !== null ? (
                  <AdaptiveComebackReview
                    key={`${data.comebackStartedAt}-${data.comebackReview.calendarWeek}`}
                    state={comeback.state}
                    today={comeback.today}
                    outcome={data.comebackReview}
                    startedAt={data.comebackStartedAt}
                    busy={busy}
                    onPause={() => void run(() => ComebackService.pause())}
                    onReduceGoal={(daysPerWeek) =>
                      void run(() => ComebackService.updateAnswers({ answers: { daysPerWeek } }))
                    }
                    onExternalAttendance={() =>
                      void run(() =>
                        ComebackProgressService.confirmExternalAttendance(
                          data.comebackStartedAt!,
                          data.comebackReview!.calendarWeek
                        )
                      )
                    }
                    onAnswer={(startedAt, calendarWeek, feel) =>
                      void run(() =>
                        ComebackProgressService.answerReview(startedAt, calendarWeek, feel)
                      )
                    }
                  />
                ) : null}

                {!showTraining && !data.training.decision && data.training.comebackCheckin ? (
                  <SkinBox className="rounded-card border border-border-light bg-bg-card p-4">
                    <ComebackCheckinPrompt
                      week={data.training.comebackCheckin.week}
                      busy={busy}
                      onAnswer={answerComebackCheckin}
                    />
                  </SkinBox>
                ) : null}

                {showTraining ? (
                  <TrainingReviewSection
                    data={data}
                    busy={busy}
                    onDecide={reviewTraining}
                    onComebackCheckin={answerComebackCheckin}
                    onChangeConsistencyGoal={changeConsistencyGoal}
                    onOpenGoals={() => setPanel({ kind: 'fitnessGoals' })}
                    onPreviewNext={() =>
                      data.training.next &&
                      router.push({
                        pathname: '/app/workout/workouts',
                        params: { previewTemplateId: data.training.next.template.id },
                      })
                    }
                    onEditPlan={() => setPanel({ kind: 'editRules' })}
                    onLogWorkout={() => router.push('/app/workout/workouts')}
                  />
                ) : null}

                {showNutrition && isDeficitOfferDue(comeback.state, comeback.week) ? (
                  <ComebackDeficitOffer state={comeback.state} />
                ) : null}

                {showNutrition ? (
                  <NutritionReviewSection
                    data={data}
                    busy={busy}
                    onApply={() => apply()}
                    onKeep={keep}
                    onEdit={openEditor}
                    onSwitchWeekly={switchWeekly}
                    onEditGoal={() => setPanel({ kind: 'editGoal' })}
                    onLogWeight={(day) => setPanel({ kind: 'logWeight', day })}
                    onLogFood={(day) =>
                      router.push({
                        pathname: '/app/nutrition/food',
                        params: { date: formatLocalCalendarDayIso(new Date(day)) },
                      })
                    }
                    onLogFirstMeal={() => router.push('/app/nutrition/food')}
                  />
                ) : null}

                <SkinBox className="gap-3 rounded-card border border-border-light bg-bg-card p-4">
                  <Text className="text-base font-semibold text-text-primary">
                    {t('weeklyReview.settings')}
                  </Text>
                  <Text className="text-sm text-text-secondary">{t('weeklyReview.weekday')}</Text>
                  <WeekdayChoiceChips value={data.weekday} onChange={changeWeekday} />
                  <ToggleInput
                    items={[
                      {
                        key: 'weekly-review',
                        label: t('weeklyReview.reminder'),
                        value: reminder,
                        // eslint-disable-next-line @typescript-eslint/no-misused-promises
                        onValueChange: toggleReminder,
                      },
                    ]}
                  />
                </SkinBox>

                {data.reviews.length || legacy.length ? (
                  <View className="gap-2">
                    <Text className="text-lg font-semibold text-text-primary">
                      {t('weeklyReview.history')}
                    </Text>
                    {data.reviews.map((review) => (
                      <ListRow
                        key={review.id}
                        variant="card"
                        title={t('weeklyReview.period', {
                          start: formatDate(review.periodStart),
                          end: formatDate(review.periodEnd - 1),
                        })}
                        subtitle={historyLabelKeys(review)
                          .map((key) => t(key))
                          .reduce(
                            (first, second) =>
                              first ? t('common.joinDot', { first, second }) : second,
                            ''
                          )}
                        onPress={() => setSelectedReview(review.id)}
                      />
                    ))}
                    {(showAllHistory ? legacy : legacy.slice(0, LEGACY_HISTORY_PREVIEW)).map(
                      (review) => (
                        <ListRow
                          key={review.id}
                          variant="card"
                          title={t('common.joinDot', {
                            first: t('weeklyReview.legacy'),
                            second: formatDate(review.checkinDate),
                          })}
                          onPress={() => setPanel({ kind: 'legacyCheckin', id: review.id })}
                        />
                      )
                    )}
                    {legacy.length > LEGACY_HISTORY_PREVIEW ? (
                      <TextButton
                        accessibilityState={{ expanded: showAllHistory }}
                        onPress={() => setShowAllHistory(!showAllHistory)}
                        label={
                          showAllHistory
                            ? t('weeklyReview.showFewer')
                            : t('weeklyReview.showAll', { count: formatInteger(legacy.length) })
                        }
                      />
                    ) : null}
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        </KeyboardAwareScrollView>
        {modal}
      </AreaLockGate>
    </MasterLayout>
  );
}
