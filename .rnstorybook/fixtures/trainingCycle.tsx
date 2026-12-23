import { createContext, type ReactNode, useContext, useState } from 'react';
import { action } from 'storybook/actions';

import type { MenstrualCycleContextType } from '@/components/MenstrualCycleContext';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';
import { DEFAULT_CYCLE_REMINDERS } from '@/utils/cycle/cycleReminders';
import { buildCycleSnapshot } from '@/utils/cycle/cycleSnapshot';
import { addCalendarDays } from '@/utils/cycle/dates';
import type {
  CycleConfig,
  CycleContextDto,
  CycleDayLogDto,
  CyclePeriodDto,
} from '@/utils/cycle/types';

export const cycleToday = localDayStartFromUtcMs(Date.now());
export const cyclePeriods: CyclePeriodDto[] = [112, 84, 56, 28, 5].map((ago, i) => ({
  id: `story-period-${i}`,
  cycleId: 'story-cycle',
  startDate: addCalendarDays(cycleToday, -ago),
  endDate: addCalendarDays(cycleToday, -ago + 4),
  endKind: 'logged',
  timezone: '+00:00',
  excludedFromStats: false,
  note: i === 2 ? 'Travel week' : '',
}));
export const cycleContexts: CycleContextDto[] = [
  {
    id: 'story-context',
    cycleId: 'story-cycle',
    effectiveFrom: addCalendarDays(cycleToday, -140),
    timezone: '+00:00',
    lifeStage: 'regular',
    contraception: 'none',
    note: 'Synthetic story context',
  },
];
export const cycleLogs: CycleDayLogDto[] = cyclePeriods.flatMap((p, i) =>
  [0, 1, 2].map<CycleDayLogDto>((offset) => ({
    id: `story-log-${i}-${offset}`,
    date: addCalendarDays(p.startDate, offset),
    timezone: '+00:00',
    bleeding: offset === 0 ? 'medium' : 'light',
    symptoms: [
      { key: 'cramps', severity: offset === 0 ? 2 : 1 },
      { key: 'headache', severity: 1 },
    ],
    noSymptoms: false,
    pain: offset === 0 ? 8 : 3,
    energy: offset === 0 ? 3 : 6,
    note: offset === 0 ? 'Rest day' : '',
    observations: {
      sleepHours: 7 + offset * 0.25,
      temperatureC: 36.4 + offset * 0.1,
      tags: 'work',
    },
  }))
);
export const cycleConfig: CycleConfig = {
  fallbackCycleLength: 28,
  cycleLengthKnown: true,
  fallbackPeriodDuration: 5,
  goals: ['timing', 'symptoms', 'mood'],
  quickLog: ['cramps'],
  pinSuggested: [],
  customSymptoms: ['Head pressure'],
  enabledFields: ['sleepHours', 'temperatureC', 'medication', 'tags', 'impact', 'lhTest'],
  customFields: [{ id: 'focus', label: 'Focus', kind: 'rating', min: 0, max: 10 }],
  reminders: { ...DEFAULT_CYCLE_REMINDERS, period: true, daily: true },
};
const event = action('Cycle fixture action');
const report = async (...data: unknown[]) => {
  event(...data);
};

const snapshot = buildCycleSnapshot({
  periods: cyclePeriods,
  contexts: cycleContexts,
  config: cycleConfig,
  nowMs: cycleToday,
  showPredictions: true,
  showFertility: true,
});
// The cycle UI only uses the non-null record here to determine tracking state. No model or DB opened.
const marker = { id: 'story-cycle' } as MenstrualCycleContextType['cycle'];
const initial: MenstrualCycleContextType = {
  cycle: marker,
  pausedCycle: null,
  isLoading: false,
  isActive: true,
  config: cycleConfig,
  periods: cyclePeriods,
  dayLogs: cycleLogs,
  contexts: cycleContexts,
  moods: cycleLogs.map((log) => ({ date: log.date, value: log.energy === 3 ? 1 : 3 })),
  moodsLoading: false,
  moodsError: false,
  activeContext: snapshot.activeContext,
  guidance: snapshot.guidance,
  history: snapshot.history,
  predictionStats: snapshot.stats,
  timeline: snapshot.timeline,
  activePeriod: snapshot.activePeriod,
  today: cycleToday,
  createCycle: report,
  updateConfig: report,
  startPeriod: report,
  endPeriod: report,
  addPastPeriod: report,
  updatePeriod: report,
  removePeriod: report,
  restorePeriod: report,
  patchDayLog: async (date, update) => {
    const next = update(cycleLogs.find((log) => log.date === date));
    event('Patch day log', next);
    return next;
  },
  saveDayLog: report,
  setContext: report,
  removeContext: report,
  deactivateTracking: report,
  resumeTracking: report,
  setTrackingMode: report,
  deleteAllData: report,
};
const CyclePreviewContext = createContext<MenstrualCycleContextType>(initial);

export function CyclePreviewProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState(cycleConfig);
  const [dayLogs, setDayLogs] = useState(cycleLogs);
  const [periods, setPeriods] = useState(cyclePeriods);
  const [contexts, setContexts] = useState(cycleContexts);
  const [moods, setMoods] = useState(initial.moods);
  const [mode, setMode] = useState<'bleeding' | 'symptoms' | 'skip'>('bleeding');
  const snap = buildCycleSnapshot({
    periods,
    contexts,
    config,
    nowMs: cycleToday,
    showPredictions: true,
    showFertility: true,
  });
  const saveDayLog: MenstrualCycleContextType['saveDayLog'] = async (input, mood) => {
    event('Save day log', input, mood);
    setDayLogs((current) => [
      ...current.filter((log) => log.date !== input.date),
      { ...input, id: 'story-log-' + input.date, timezone: '+00:00' },
    ]);
    if (mood != null) {
      setMoods((current) => [
        ...current.filter((log) => log.date !== input.date),
        { date: input.date, value: mood },
      ]);
    }
  };

  const value: MenstrualCycleContextType = {
    ...initial,
    config,
    dayLogs,
    periods,
    contexts,
    moods,
    activeContext: snap.activeContext,
    guidance: snap.guidance,
    history: snap.history,
    predictionStats: snap.stats,
    timeline: snap.timeline,
    activePeriod: snap.activePeriod,
    cycle: mode === 'skip' ? null : marker,
    pausedCycle: mode === 'skip' ? marker : null,
    isActive: mode !== 'skip',
    updateConfig: async (update) => {
      event('Update config', update);
      setConfig((current) => {
        const patch = typeof update === 'function' ? update(current) : update;
        return {
          ...current,
          ...patch,
          reminders: patch.reminders
            ? { ...DEFAULT_CYCLE_REMINDERS, ...current.reminders, ...patch.reminders }
            : current.reminders,
        };
      });
    },
    saveDayLog,
    patchDayLog: async (date, update) => {
      const next = update(dayLogs.find((log) => log.date === date));
      await saveDayLog(next);
      return next;
    },
    updatePeriod: async (id, patch) => {
      event('Update period', id, patch);
      setPeriods((current) => current.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    },
    removePeriod: async (id) => {
      event('Remove period', id);
      setPeriods((current) => current.filter((p) => p.id !== id));
    },
    setTrackingMode: async (next) => {
      event('Tracking mode', next);
      setMode(next);
      if (next !== 'skip') {
        setContexts((current) => [
          ...current,
          {
            id: 'story-mode',
            cycleId: 'story-cycle',
            effectiveFrom: cycleToday,
            timezone: '+00:00',
            lifeStage: next === 'symptoms' ? 'no_bleeding' : 'regular',
            contraception: 'none',
            note: '',
          },
        ]);
      }
    },
  };
  return <CyclePreviewContext.Provider value={value}>{children}</CyclePreviewContext.Provider>;
}

export function useMenstrualCycle(): MenstrualCycleContextType {
  return useContext(CyclePreviewContext);
}

export const MenstrualCycleProvider = CyclePreviewProvider;
export const useMenstrualCycleContext = useMenstrualCycle;
