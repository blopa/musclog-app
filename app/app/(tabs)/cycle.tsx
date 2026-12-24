import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  CalendarHeart,
  CheckCircle,
  CircleDot,
  HeartPulse,
  Plus,
  Settings,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { AppointmentSummarySheet } from '@/components/cycle/AppointmentSummarySheet';
import { ContextTimeline } from '@/components/cycle/ContextTimeline';
import { CycleCalendar } from '@/components/cycle/CycleCalendar';
import { CycleCareCard } from '@/components/cycle/CycleCareCard';
import { CycleComparison } from '@/components/cycle/CycleComparison';
import { CycleDaySheet } from '@/components/cycle/CycleDaySheet';
import { CycleInsightsCard } from '@/components/cycle/CycleInsightsCard';
import { CycleTrends } from '@/components/cycle/CycleTrends';
import { DayLogSummary } from '@/components/cycle/DayLogSummary';
import { PeriodHistoryList } from '@/components/cycle/PeriodHistoryList';
import { PinSuggestionCard } from '@/components/cycle/PinSuggestionCard';
import { PredictionCard } from '@/components/cycle/PredictionCard';
import { PredictionDetailsSheet } from '@/components/cycle/PredictionDetailsSheet';
import { QuickLogRow } from '@/components/cycle/QuickLogRow';
import { ReminderExplainerSheet } from '@/components/cycle/ReminderExplainerSheet';
import { DateNavigator } from '@/components/DateNavigator';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { CycleContextModal } from '@/components/modals/CycleContextModal';
import { CyclePortabilityModal } from '@/components/modals/CyclePortabilityModal';
import { CycleSettingsModal } from '@/components/modals/CycleSettingsModal';
import { EditPeriodModal } from '@/components/modals/EditPeriodModal';
import { PeriodLogModal } from '@/components/modals/PeriodLogModal';
import { PhaseWheel } from '@/components/PhaseWheel';
import { ScrollableChipRow } from '@/components/ScrollableChipRow';
import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { AnimatedContent } from '@/components/theme/AnimatedContent';
import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import { ListRow } from '@/components/theme/ListRow';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { TextButton } from '@/components/theme/TextButton';
import { CYCLE_PHASE_LABEL_KEYS, type PeriodLogMode } from '@/constants/cycle';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  followTodayAfterRollover,
  localCalendarDayDate,
  localDayStartMs,
} from '@/utils/calendarDate';
import { type CycleReminderKind, isCycleReminderKind } from '@/utils/cycle/cycleReminders';
import type { CycleContextDto, CyclePeriodDto } from '@/utils/cycle/types';

type HistoryTab = 'calendar' | 'history' | 'comparison' | 'trends';

type Panel =
  | { kind: 'day' }
  | { kind: 'restore' }
  | { kind: 'settings' }
  | { kind: 'details' }
  | { kind: 'appointment' }
  | { kind: 'period'; mode: PeriodLogMode }
  | { kind: 'editPeriod'; period: CyclePeriodDto }
  | { kind: 'context'; context: CycleContextDto | null }
  | { kind: 'why'; reminder: CycleReminderKind };

export default function CycleScreen() {
  const theme = useTheme();
  const errorInk = useSkinInk('error');
  const { t } = useTranslation();
  const router = useRouter();
  const { reminder } = useLocalSearchParams<{ reminder?: string }>();
  const { formatInteger } = useFormatAppNumber();
  const { cycleShowFertility } = useSettings();
  const {
    cycle,
    pausedCycle,
    resumeTracking,
    timeline,
    predictionStats,
    activePeriod,
    periods,
    history,
    dayLogs,
    contexts,
    moods,
    guidance,
    today,
  } = useMenstrualCycle();

  const [tab, setTab] = useState<HistoryTab>('calendar');
  const [selectedDate, setSelectedDate] = useKeyedState<Date>(
    (previous) => {
      if (previous === undefined) {
        return localCalendarDayDate(new Date());
      }

      const previousToday = previous.deps[0] as number;
      return (
        followTodayAfterRollover(localDayStartMs(previous.value), previousToday, today) ??
        previous.value
      );
    },
    [today]
  );
  const reminderPanel: Panel | null =
    reminder && isCycleReminderKind(reminder) ? { kind: 'why', reminder } : null;
  const [panel, setPanelState] = useKeyedState<Panel | null>(
    (previous) => reminderPanel ?? previous?.value ?? null,
    [reminder]
  );
  const [panelOpen, setPanelOpen] = useKeyedState<boolean>(
    (previous) => reminderPanel !== null || (previous?.value ?? false),
    [reminder]
  );
  const setPanel = (next: Panel) => {
    setPanelState(next);
    setPanelOpen(true);
  };

  const close = () => {
    setPanelOpen(false);
    if (reminder) {
      router.setParams({ reminder: undefined });
    }
  };

  const day = localDayStartMs(selectedDate);
  const cycleDay = timeline?.elapsedDay ?? null;
  const currentPhase = timeline?.currentPhase ?? null;
  const avgCycleLength = predictionStats.predictedLength;
  const isOverdue = timeline?.prediction.state === 'late';
  const latestStart = periods.reduce((max, p) => Math.max(max, p.startDate), 0);
  const showFertile = cycleShowFertility && timeline?.fertileEstimate != null;

  const openDay = (selected: number) => {
    setSelectedDate(localCalendarDayDate(new Date(selected)));
    setPanel({ kind: 'day' });
  };

  const startTracking = () => {
    router.navigate({
      pathname: '/app/onboarding/cycle-setup',
      params: { nextRoute: encodeURIComponent('/app/cycle') },
    } as never);
  };

  const renderPanel = () => {
    // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
    switch (panel?.kind) {
      case 'day':
        return <CycleDaySheet visible={panelOpen} onClose={close} day={day} />;
      case 'restore':
        return <CyclePortabilityModal visible={panelOpen} onClose={close} />;
      case 'settings':
        return <CycleSettingsModal visible={panelOpen} onClose={close} />;
      case 'details':
        return <PredictionDetailsSheet visible={panelOpen} onClose={close} />;
      case 'appointment':
        return <AppointmentSummarySheet visible={panelOpen} onClose={close} />;
      case 'period':
        return (
          <PeriodLogModal
            visible={panelOpen}
            onClose={close}
            mode={panel.mode}
            initialDate={selectedDate}
          />
        );
      case 'editPeriod':
        return (
          <EditPeriodModal
            visible={panelOpen}
            onClose={close}
            period={panel.period}
            isLatest={panel.period.startDate === latestStart}
          />
        );
      case 'context':
        return <CycleContextModal visible={panelOpen} onClose={close} context={panel.context} />;
      case 'why':
        return (
          <ReminderExplainerSheet
            kind={panelOpen ? panel.reminder : null}
            onClose={close}
            onChangeReminders={() => setPanel({ kind: 'settings' })}
          />
        );
      default:
        return null;
    }
  };

  return (
    <MasterLayout>
      <ScreenHeader
        title={t('cycle.title')}
        destination="cycle"
        lockArea="cycle"
        subtitle={
          cycle && !guidance.hidePeriodActions && (currentPhase || isOverdue) ? (
            <View className="mt-0.5">
              {cycleDay != null && currentPhase ? (
                <Text numberOfLines={1} className="text-sm font-semibold text-accent-primary">
                  {t(CYCLE_PHASE_LABEL_KEYS[currentPhase])}
                </Text>
              ) : null}
              {isOverdue ? (
                <Text numberOfLines={1} className="text-sm text-text-tertiary">
                  {t('cycle.periodNotLogged')}
                </Text>
              ) : null}
            </View>
          ) : null
        }
        actions={
          <IconButton
            icon={Settings}
            variant="header"
            accessibilityLabel={t('cycle.settings.title')}
            onPress={() => setPanel({ kind: 'settings' })}
          />
        }
      />
      <AreaLockGate area="cycle">
        <KeyboardAwareScrollView
          bottomOffset={16}
          className="flex-1"
          showsVerticalScrollIndicator={false}
        >
          <AnimatedContent>
            <View className="px-4 pb-8 pt-6">
              {!cycle ? (
                <SkinBox className="mb-8 items-center rounded-card bg-bg-tint p-8">
                  <CalendarHeart size={40} color={theme.colors.text.secondary} />
                  <Text className="mt-4 text-center text-lg font-semibold text-text-primary">
                    {pausedCycle ? t('cycle.noData.pausedTitle') : t('cycle.noData.title')}
                  </Text>
                  <Text className="mt-2 text-center text-sm text-text-secondary">
                    {pausedCycle
                      ? t('cycle.noData.pausedDescription')
                      : t('cycle.noData.description')}
                  </Text>
                  <TextButton
                    label={t('cycle.complete.restoreFirst')}
                    onPress={() => setPanel({ kind: 'restore' })}
                  />
                  <View className="mt-6 w-full">
                    <Button
                      label={pausedCycle ? t('cycle.noData.resume') : t('cycle.noData.start')}
                      onPress={pausedCycle ? () => void resumeTracking() : startTracking}
                      variant="accent"
                      width="full"
                    />
                  </View>
                </SkinBox>
              ) : (
                <>
                  {guidance.hidePeriodActions ? null : (
                    <View className="mb-6 gap-3">
                      {activePeriod ? (
                        <>
                          <SkinBox
                            tone="error"
                            className="flex-row items-center gap-3 rounded-card px-4 py-3"
                            style={{ backgroundColor: theme.colors.tint.rose10 }}
                          >
                            <CircleDot size={16} color={errorInk ?? theme.colors.rose.brand} />
                            <Text
                              className="text-sm font-semibold"
                              style={{ color: errorInk ?? theme.colors.rose.brand }}
                            >
                              {cycleDay != null
                                ? t('cycle.periodActive', { day: formatInteger(cycleDay) })
                                : t('cycle.periodActiveGeneric')}
                            </Text>
                          </SkinBox>
                          <Button
                            label={t('cycle.actions.periodEnded')}
                            icon={CheckCircle}
                            variant="roseOutline"
                            width="full"
                            onPress={() => setPanel({ kind: 'period', mode: 'end' })}
                          />
                        </>
                      ) : (
                        <Button
                          label={t('cycle.actions.periodStarted')}
                          icon={CircleDot}
                          variant="rose"
                          width="full"
                          onPress={() => setPanel({ kind: 'period', mode: 'start' })}
                        />
                      )}
                    </View>
                  )}

                  <View className="mb-6 gap-4">
                    <DateNavigator selectedDate={selectedDate} onDateChange={setSelectedDate} />
                    <QuickLogRow day={day} />
                    <DayLogSummary
                      log={dayLogs.find((log) => log.date === day)}
                      mood={moods.find((m) => m.date === day)?.value}
                      onEdit={() => setPanel({ kind: 'day' })}
                    />
                  </View>

                  {cycleDay != null && !guidance.hidePeriodActions ? (
                    <View className="mb-6 items-center justify-center">
                      <PhaseWheel
                        currentPhase={currentPhase}
                        cycleDay={cycleDay}
                        totalDays={avgCycleLength}
                        segments={timeline?.segments ?? null}
                      />
                    </View>
                  ) : null}
                  <PredictionCard onOpenDetails={() => setPanel({ kind: 'details' })} />

                  <PinSuggestionCard />
                  <CycleInsightsCard />
                  <CycleCareCard
                    day={day}
                    onAppointment={() => setPanel({ kind: 'appointment' })}
                  />

                  <View className="mb-4 flex-row items-center justify-between">
                    <Text className="text-lg font-semibold text-text-primary">
                      {t('cycle.history.title')}
                    </Text>
                    <IconButton
                      icon={Plus}
                      accessibilityLabel={t('cycle.actions.logPastPeriod')}
                      color={theme.colors.accent.primary}
                      onPress={() => setPanel({ kind: 'period', mode: 'past' })}
                    />
                  </View>

                  <View className="mb-4">
                    <ScrollableChipRow<HistoryTab>
                      tabs={[
                        { id: 'calendar', label: t('cycle.history.tabCalendar') },
                        { id: 'history', label: t('cycle.history.tabHistory') },
                        { id: 'comparison', label: t('cycle.comparison.tab') },
                        { id: 'trends', label: t('cycle.complete.trends') },
                      ]}
                      activeTab={tab}
                      onTabChange={setTab}
                      role="radio"
                      showContainer={false}
                      revealActiveTab
                      scrollViewContentContainerStyle={{}}
                    />
                  </View>

                  {tab === 'trends' ? <CycleTrends onSelectDay={openDay} /> : null}
                  {tab === 'calendar' ? (
                    <CycleCalendar
                      periods={periods}
                      dayLogs={dayLogs}
                      timeline={timeline}
                      today={today}
                      selectedDay={day}
                      showFertile={showFertile}
                      onSelectDay={openDay}
                    />
                  ) : null}
                  {tab === 'comparison' ? <CycleComparison onSelectDay={openDay} /> : null}
                  {tab === 'history' ? (
                    <View>
                      <PeriodHistoryList
                        periods={periods}
                        history={history}
                        onEdit={(period) => setPanel({ kind: 'editPeriod', period })}
                        onLogPast={() => setPanel({ kind: 'period', mode: 'past' })}
                      />
                      <ContextTimeline
                        contexts={contexts}
                        onEdit={(context) => setPanel({ kind: 'context', context })}
                      />
                      <View className="mt-4">
                        <ListRow
                          variant="card"
                          icon={HeartPulse}
                          title={t('cycle.settings.changeContext')}
                          onPress={() => setPanel({ kind: 'context', context: null })}
                        />
                      </View>
                    </View>
                  ) : null}
                </>
              )}
            </View>
            <View pointerEvents="none" style={{ height: theme.spacing.margin.base }} />
          </AnimatedContent>
        </KeyboardAwareScrollView>

        {renderPanel()}
      </AreaLockGate>
    </MasterLayout>
  );
}
