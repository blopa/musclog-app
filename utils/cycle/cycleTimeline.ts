import { LUTEAL_PHASE_DAYS, OVULATORY_HALF_WINDOW_DAYS } from '@/constants/cycle';
import { localDayStartFromUtcMs, MS_PER_SOLAR_DAY } from '@/utils/calendarDate';

import type { PredictionStats } from './cycleStats';
import { addCalendarDays } from './dates';
import { isOngoingPeriod } from './periodRules';
import type { CyclePeriodInput } from './types';

export type CyclePhase = 'menstrual' | 'between' | 'follicular' | 'ovulatory' | 'luteal';

export interface PhaseSegment {
  key: CyclePhase;
  startDay: number;
  length: number;
}

export type PredictionState =
  'hidden' | 'insufficient' | 'upcoming' | 'window' | 'late' | 'suppressed';

export interface CycleTimeline {
  elapsedDay: number | null;
  prediction: {
    state: PredictionState;
    mostLikely: number | null;
    earliest: number | null;
    latest: number | null;
    daysLate: number;
  };
  segments: PhaseSegment[] | null;
  currentPhase: CyclePhase | null;
  fertileEstimate: { start: number; end: number } | null;
  cycleLength: number;
}

export interface TimelineOptions {
  today: number;
  showPredictions?: boolean;
  showFertility?: boolean;
  suppressed?: boolean;
}

const dayDiff = (from: number, to: number) => Math.round((to - from) / MS_PER_SOLAR_DAY);

const anchorDays = (periods: CyclePeriodInput[]): CyclePeriodInput[] =>
  periods.map((p) => ({
    ...p,
    startDate: localDayStartFromUtcMs(p.startDate),
    endDate: p.endDate != null ? localDayStartFromUtcMs(p.endDate) : null,
  }));

export function buildPhaseSegments(
  cycleLength: number,
  periodDuration: number,
  estimateOvulation: boolean
): PhaseSegment[] {
  const menstrual = Math.max(1, Math.min(periodDuration, cycleLength - 2));
  if (!estimateOvulation) {
    return [
      { key: 'menstrual', startDay: 0, length: menstrual },
      { key: 'between', startDay: menstrual, length: cycleLength - menstrual },
    ];
  }

  const ovulationDay = cycleLength - LUTEAL_PHASE_DAYS;
  const ovStart = Math.min(
    Math.max(menstrual, ovulationDay - OVULATORY_HALF_WINDOW_DAYS),
    cycleLength - 2
  );
  const ovEnd = Math.min(
    cycleLength - 2,
    Math.max(ovStart, ovulationDay + OVULATORY_HALF_WINDOW_DAYS)
  );

  return [
    { key: 'menstrual', startDay: 0, length: menstrual },
    { key: 'follicular', startDay: menstrual, length: ovStart - menstrual },
    { key: 'ovulatory', startDay: ovStart, length: ovEnd - ovStart + 1 },
    { key: 'luteal', startDay: ovEnd + 1, length: cycleLength - ovEnd - 1 },
  ];
}

function phaseAtOffset(segments: PhaseSegment[], offset: number): CyclePhase {
  const hit = segments.find((s) => offset >= s.startDay && offset < s.startDay + s.length);

  return hit ? hit.key : segments[segments.length - 1].key;
}

export function computeCycleTimeline(
  periods: CyclePeriodInput[],
  stats: PredictionStats,
  options: TimelineOptions
): CycleTimeline {
  const { today, showPredictions = true, showFertility = false, suppressed = false } = options;
  const latest = anchorDays(periods).reduce<CyclePeriodInput | null>(
    (acc, p) => (p.startDate <= today && (!acc || p.startDate > acc.startDate) ? p : acc),
    null
  );
  const cycleLength = stats.predictedLength;

  if (!latest || (stats.usableCount === 0 && stats.fallbackKnown === false)) {
    let emptyState: PredictionState = 'insufficient';
    if (suppressed) {
      emptyState = 'suppressed';
    } else if (!showPredictions) {
      emptyState = 'hidden';
    }

    return {
      elapsedDay: latest ? dayDiff(latest.startDate, today) + 1 : null,
      prediction: {
        state: emptyState,
        mostLikely: null,
        earliest: null,
        latest: null,
        daysLate: 0,
      },
      segments: null,
      currentPhase: null,
      fertileEstimate: null,
      cycleLength,
    };
  }

  const offset = dayDiff(latest.startDate, today);
  const mostLikely = addCalendarDays(latest.startDate, cycleLength);
  const earliest = addCalendarDays(
    latest.startDate,
    Math.max(15, cycleLength + stats.window.earlyDays)
  );
  const latestDate = addCalendarDays(latest.startDate, cycleLength + stats.window.lateDays);

  let state: PredictionState;
  let daysLate = 0;
  if (suppressed) {
    state = 'suppressed';
  } else if (!showPredictions) {
    state = 'hidden';
  } else if (today < earliest) {
    state = 'upcoming';
  } else if (today <= latestDate) {
    state = 'window';
  } else {
    state = 'late';
    daysLate = dayDiff(latestDate, today);
  }

  const segments =
    state === 'upcoming' || state === 'window'
      ? buildPhaseSegments(cycleLength, stats.avgPeriodDuration, showFertility)
      : null;

  let inPeriod: boolean;
  if (isOngoingPeriod(latest, today)) {
    inPeriod = true;
  } else if (latest.endDate != null) {
    inPeriod = today <= latest.endDate;
  } else {
    inPeriod = latest.endKind !== 'open' && offset < stats.avgPeriodDuration;
  }

  let currentPhase: CyclePhase | null = null;
  if (inPeriod) {
    currentPhase = 'menstrual';
  } else if (segments) {
    currentPhase = phaseAtOffset(segments, offset);
  }

  let fertileEstimate: CycleTimeline['fertileEstimate'] = null;
  if (showFertility && segments) {
    const ovulation = addCalendarDays(latest.startDate, cycleLength - LUTEAL_PHASE_DAYS);
    fertileEstimate = {
      start: addCalendarDays(ovulation, -5),
      end: addCalendarDays(ovulation, 1),
    };
  }

  return {
    elapsedDay: offset + 1,
    prediction: { state, mostLikely, earliest, latest: latestDate, daysLate },
    segments,
    currentPhase,
    fertileEstimate,
    cycleLength,
  };
}
