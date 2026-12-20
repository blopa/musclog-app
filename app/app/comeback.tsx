import { useFocusEffect, useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { type ReactNode, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { ComebackConsistencyMilestones } from '@/components/comeback/ComebackConsistencyMilestones';
import {
  ComebackDeficitOffer,
  isDeficitOfferDue,
} from '@/components/comeback/ComebackDeficitOffer';
import { ComebackGraduationReport } from '@/components/comeback/ComebackGraduationReport';
import { ComebackReflection } from '@/components/comeback/ComebackReflection';
import { ComebackSetupModal } from '@/components/comeback/ComebackSetupModal';
import { ComebackTips } from '@/components/comeback/ComebackTips';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ListRow } from '@/components/theme/ListRow';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TextButton } from '@/components/theme/TextButton';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { WEEKLY_REVIEW_ROUTE } from '@/constants/weeklyReviewRoute';
import { useSnackbar } from '@/context/SnackbarContext';
import { WorkoutTodayRepository } from '@/database/repositories/WorkoutTodayRepository';
import { ComebackNutritionService } from '@/database/services/ComebackNutritionService';
import {
  type ComebackProgress,
  ComebackProgressService,
} from '@/database/services/ComebackProgressService';
import { ComebackService } from '@/database/services/ComebackService';
import { useComebackState } from '@/hooks/useComebackState';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { planWeeks } from '@/utils/comeback/comebackPlanSummary';
import { checkpointsDue, latestComebackReview } from '@/utils/comeback/comebackProgram';
import type { ComebackTrackingDepth } from '@/utils/comeback/comebackState';
import {
  maintenanceWeek,
  maintenanceWeeks,
  offersMaintenanceReview,
} from '@/utils/comeback/comebackSupport';
import { minimumDayKey, rampEndsAt } from '@/utils/comeback/comebackTransitions';
import type { GraduationReport } from '@/utils/comeback/graduationReport';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import { getWeightUnitI18nKey } from '@/utils/units';

const COMEBACK_LOCK_AREAS = ['workout', 'nutrition'] as const;

function signOf(change: number): string {
  if (change > 0) {
    return '+';
  }

  return change < 0 ? '−' : '';
}

export default function ComebackScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { units } = useSettings();
  const { locale } = useFormatAppNumber();
  const { state, phase, week, rampWeeks, today, isLoading } = useComebackState();
  const [progress, setProgress] = useState<ComebackProgress | null>(null);
  const [graduation, setGraduation] = useState<GraduationReport | null>(null);
  const [depth, setDepth] = useState<ComebackTrackingDepth>('full');
  const [setupOpen, setSetupOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [summary, currentDepth] = await Promise.all([
        ComebackProgressService.summarize(state),
        ComebackNutritionService.currentTrackingDepth(),
      ]);
      setProgress(summary);
      setDepth(currentDepth);
      if (phase === 'graduated' || state.support?.maintenanceAt !== undefined) {
        setGraduation(await ComebackProgressService.graduationReport(state));
      } else {
        setGraduation(null);
      }
    } catch (error) {
      handleError(error, 'comebackScreen.load');
    }
  }, [state, phase]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      handleError(error, 'comebackScreen', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setBusy(false);
    }
  };

  const maintenance = maintenanceWeek(state, today);
  const paused = phase === 'paused';
  const running = phase === 'ramp' || phase === 'graduated' || paused;
  const due = checkpointsDue(state, today);
  const reviewCheckpoints = due.filter((entry) => entry <= 4);
  const reflections = due.filter((entry) => entry > 4);
  const doneToday = state.minimumDays.includes(minimumDayKey(today));
  const adaptiveReview = latestComebackReview(state);
  const rows = planWeeks(state.answers, rampWeeks);
  const endsAt = rampEndsAt(state, rampWeeks);
  const dateLabel = (value: number) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
      month: 'short',
      day: 'numeric',
    }).format(value);

  let heading = t('comeback.card.week', { week, total: rampWeeks });
  let subline: string | null = null;
  if (paused) {
    heading = t('comeback.support.paused');
    subline = t('comeback.support.pausedBody');
  } else if (phase === 'graduated') {
    heading = t('comeback.screen.graduatedTitle');
    subline = t('comeback.screen.graduatedBody');
  } else if (endsAt !== null) {
    subline = t('comeback.screen.endsOn', { date: dateLabel(endsAt) });
  }

  let weightLine: string | null = null;
  if (progress?.weight) {
    const change = progress.weight.nowKg - progress.weight.startKg;
    const sign = signOf(change);

    weightLine = t('comeback.screen.weightChange', {
      change: `${sign}${formatDisplayWeightKg(locale, units, Math.abs(change))}`,
      unit: t(getWeightUnitI18nKey(units)),
    });
  }

  const openQuickWorkout = () =>
    run(async () => {
      const upcoming = await WorkoutTodayRepository.upcoming();
      const next = upcoming.find(
        (row) =>
          !row.completedToday &&
          row.template.type !== 'cardio' &&
          row.template.type !== 'flexibility'
      );
      if (next) {
        router.push({
          pathname: '/app/workout/workouts',
          params: { previewTemplateId: next.template.id },
        });
      } else {
        router.push('/app/workout/workouts');
      }
    });

  const toggleDepth = (target: ComebackTrackingDepth, on: boolean) =>
    run(async () => {
      await ComebackNutritionService.setTrackingDepth(on ? target : 'full');
      setDepth(on ? target : 'full');
    });

  let endControl: ReactNode;
  if (phase === 'graduated') {
    endControl = (
      <Button
        label={t('comeback.screen.finish')}
        variant="accent"
        size="md"
        width="full"
        loading={busy}
        onPress={() => void run(() => ComebackService.finish())}
      />
    );
  } else if (confirmEnd) {
    endControl = (
      <SkinBox className="gap-2 rounded-control border border-border-light bg-bg-card p-3">
        <Text className="text-sm text-text-primary">{t('comeback.screen.endConfirm')}</Text>
        <View className="flex-row gap-3">
          <Button
            label={t('comeback.screen.endConfirmYes')}
            variant="outline"
            size="md"
            width="flex-1"
            loading={busy}
            onPress={() =>
              void run(async () => {
                await ComebackService.end();
                setConfirmEnd(false);
                showSnackbar('success', t('comeback.screen.ended'));
              })
            }
          />
          <Button
            label={t('comeback.screen.endConfirmNo')}
            variant="outline"
            size="md"
            width="flex-1"
            onPress={() => setConfirmEnd(false)}
          />
        </View>
      </SkinBox>
    );
  } else {
    endControl = (
      <TextButton
        label={t('comeback.screen.end')}
        tone="danger"
        onPress={() => setConfirmEnd(true)}
      />
    );
  }

  return (
    <MasterLayout>
      <ScreenHeader title={t('comeback.title')} lockArea={COMEBACK_LOCK_AREAS} />
      <AreaLockGate area={COMEBACK_LOCK_AREAS}>
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 48 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-6 px-4 pt-4">
            {!isLoading &&
            graduation &&
            (phase === 'graduated' || state.support?.maintenanceAt !== undefined) ? (
              <ComebackGraduationReport report={graduation} />
            ) : null}
            {!isLoading && maintenance !== null ? (
              <SkinBox className="gap-3 rounded-card border border-border-light bg-bg-card p-4">
                <Text className="text-lg font-semibold text-text-primary">
                  {t('comeback.support.maintenanceTitle', {
                    week: maintenance,
                    total: maintenanceWeeks,
                  })}
                </Text>
                <Text className="text-sm text-text-secondary">
                  {t('comeback.support.maintenanceBody')}
                </Text>
                {offersMaintenanceReview(maintenance) ? (
                  <Button
                    label={t('comeback.support.review')}
                    variant="outline"
                    size="md"
                    width="full"
                    onPress={() => router.push(WEEKLY_REVIEW_ROUTE)}
                  />
                ) : null}
                <TextButton
                  label={t('comeback.support.dismiss')}
                  onPress={() => void run(() => ComebackService.dismissMaintenance())}
                />
              </SkinBox>
            ) : null}
            {!isLoading && !running && maintenance === null ? (
              <View className="gap-4">
                <Text className="text-base text-text-primary">
                  {t(
                    phase === 'ended'
                      ? 'comeback.screen.endedBody'
                      : 'comeback.screen.notStartedBody'
                  )}
                </Text>
                <Button
                  label={t('comeback.screen.startPlan')}
                  variant="accent"
                  size="md"
                  width="full"
                  onPress={() => setSetupOpen(true)}
                  testID="comeback-screen-start"
                />
              </View>
            ) : null}
            {!isLoading && running ? (
              <>
                <View className="gap-3">
                  <SectionLabel tone="accent">{t('comeback.screen.thisWeek')}</SectionLabel>
                  <Text className="text-2xl font-bold text-text-primary">{heading}</Text>
                  {subline ? <Text className="text-sm text-text-secondary">{subline}</Text> : null}
                  {paused ? (
                    <View className="gap-2">
                      <Text className="text-sm text-text-secondary">
                        {t('comeback.support.resumeSafety')}
                      </Text>
                      <Button
                        label={t('comeback.support.resume')}
                        variant="accent"
                        size="md"
                        width="full"
                        loading={busy}
                        onPress={() => void run(() => ComebackService.resume())}
                      />
                    </View>
                  ) : null}
                  {phase === 'ramp' ? (
                    <Button
                      label={t('comeback.support.pause')}
                      variant="outline"
                      size="md"
                      width="full"
                      loading={busy}
                      onPress={() => void run(() => ComebackService.pause())}
                    />
                  ) : null}
                  {phase === 'ramp' && tracksWorkouts(state.track) ? (
                    <>
                      <Button
                        label={t('comeback.quick.choose')}
                        variant="outline"
                        size="md"
                        width="full"
                        loading={busy}
                        onPress={() => void openQuickWorkout()}
                        testID="comeback-quick-shortcut"
                      />
                      <Text className="text-xs text-text-secondary">
                        {t('comeback.quick.hint')}
                      </Text>
                    </>
                  ) : null}
                  <Button
                    label={doneToday ? t('comeback.card.minimumDone') : t('comeback.card.minimum')}
                    variant={doneToday ? 'outline' : 'accent'}
                    size="md"
                    width="full"
                    icon={doneToday ? Check : undefined}
                    loading={busy}
                    onPress={() =>
                      void run(() =>
                        doneToday
                          ? ComebackService.undoMinimumDay(today)
                          : ComebackService.logMinimumDay(today)
                      )
                    }
                  />
                  <Text className="text-xs text-text-tertiary">
                    {t('comeback.card.minimumHint')}
                  </Text>
                </View>

                {adaptiveReview || reviewCheckpoints.length > 0 ? (
                  <ListRow
                    variant="card"
                    title={t('comeback.screen.checkpointTitle', {
                      week: adaptiveReview?.calendarWeek ?? reviewCheckpoints[0],
                    })}
                    subtitle={t('comeback.screen.checkpointBody')}
                    onPress={() => router.push(WEEKLY_REVIEW_ROUTE)}
                    testID="comeback-checkpoint-link"
                  />
                ) : null}

                {reflections.map((entry) => (
                  <ComebackReflection
                    key={entry}
                    week={entry}
                    answers={state.answers}
                    includesNutrition={tracksNutrition(state.track)}
                  />
                ))}

                {isDeficitOfferDue(state, week) ? <ComebackDeficitOffer state={state} /> : null}

                {progress ? (
                  <ComebackConsistencyMilestones
                    state={state}
                    workouts={progress.workouts}
                    foodDays={progress.foodDays}
                  />
                ) : null}

                {tracksWorkouts(state.track) ? (
                  <View className="gap-2">
                    <SectionLabel>{t('comeback.screen.program')}</SectionLabel>
                    {rows.map((row) => {
                      const current = phase === 'ramp' && row.week === week;

                      return (
                        <SkinBox
                          tone={current ? 'success' : 'neutral'}
                          nested
                          key={row.week}
                          className={`rounded-control border p-3 ${current ? 'border-accent-primary bg-accent-primary/10' : 'border-border-light bg-bg-card'}`}
                        >
                          <Text className="text-sm font-semibold text-text-primary">
                            {t('comeback.plan.weekLabel', { week: row.week })}
                          </Text>
                          <Text className="text-sm text-text-secondary">
                            {row.sets === null
                              ? t('comeback.plan.weekRowPlanSets', {
                                  rir: row.rir,
                                  percent: row.percent,
                                })
                              : t('comeback.plan.weekRow', {
                                  count: row.sets,
                                  rir: row.rir,
                                  percent: row.percent,
                                })}
                          </Text>
                        </SkinBox>
                      );
                    })}
                    <Text className="text-xs text-text-tertiary">
                      {t('comeback.screen.programFootnote')}
                    </Text>
                  </View>
                ) : null}

                <View className="gap-2">
                  <SectionLabel>{t('comeback.screen.sinceTitle')}</SectionLabel>
                  <SkinBox className="gap-1 rounded-control border border-border-light bg-bg-card p-3">
                    {tracksWorkouts(state.track) ? (
                      <Text className="text-sm tabular-nums text-text-primary">
                        {t('comeback.screen.sinceWorkouts', { count: progress?.workouts ?? 0 })}
                      </Text>
                    ) : null}
                    {tracksNutrition(state.track) ? (
                      <Text className="text-sm tabular-nums text-text-primary">
                        {t('comeback.screen.sinceFood', { count: progress?.foodDays ?? 0 })}
                      </Text>
                    ) : null}
                    <Text className="text-sm tabular-nums text-text-primary">
                      {t('comeback.screen.sinceMinimum', { count: progress?.minimumDays ?? 0 })}
                    </Text>
                    {weightLine ? (
                      <Text className="text-sm tabular-nums text-text-primary">{weightLine}</Text>
                    ) : null}
                  </SkinBox>
                  <Text className="text-xs text-text-tertiary">
                    {t('comeback.screen.sinceFootnote')}
                  </Text>
                </View>

                {tracksNutrition(state.track) ? (
                  <View className="gap-3">
                    <SectionLabel>{t('comeback.screen.eatingTitle')}</SectionLabel>
                    <ComebackTips answers={state.answers} />
                    <ToggleInput
                      items={[
                        {
                          key: 'mealsOnly',
                          label: t('comeback.screen.toggleMealsOnly'),
                          subtitle: t('comeback.screen.toggleMealsOnlyHint'),
                          value: depth === 'mealsOnly',
                          onValueChange: (on) => void toggleDepth('mealsOnly', on),
                          disabled: busy,
                        },
                        {
                          key: 'proteinOnly',
                          label: t('comeback.screen.toggleProteinOnly'),
                          subtitle: t('comeback.screen.toggleProteinOnlyHint'),
                          value: depth === 'caloriesProtein',
                          onValueChange: (on) => void toggleDepth('caloriesProtein', on),
                          disabled: busy,
                        },
                      ]}
                    />
                  </View>
                ) : null}

                <View className="gap-2">
                  <ListRow
                    variant="card"
                    title={t('comeback.screen.edit')}
                    onPress={() => setSetupOpen(true)}
                    testID="comeback-edit"
                  />
                  {endControl}
                </View>
              </>
            ) : null}
          </View>
        </ScrollView>
        {setupOpen ? (
          <ComebackSetupModal
            visible={setupOpen}
            onClose={() => setSetupOpen(false)}
            mode={running ? 'edit' : 'start'}
            initialAnswers={running ? state.answers : undefined}
            initialTrack={running ? state.track : undefined}
            onDone={(result) => {
              setSetupOpen(false);
              if (result) {
                showSnackbar(
                  result.failures.length > 0 ? 'error' : 'success',
                  t(
                    result.failures.length > 0
                      ? 'comeback.card.setupPartial'
                      : 'comeback.card.setupDone'
                  )
                );
              }
            }}
          />
        ) : null}
      </AreaLockGate>
    </MasterLayout>
  );
}
