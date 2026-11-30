import { STALE_OPEN_PERIOD_DAYS } from '@/constants/cycle';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';

import type { CycleTimeline } from './cycleTimeline';
import { isBleeding } from './dayLog';
import { periodLastDay } from './periodRules';
import type { BleedingLevel, CycleDayLogDto, CyclePeriodInput } from './types';

export interface DayMarkers {
  period: boolean;
  bleeding: BleedingLevel | null;
  predicted: boolean;
  fertile: boolean;
  observation: boolean;
}

export const EMPTY_MARKERS: DayMarkers = {
  period: false,
  bleeding: null,
  predicted: false,
  fertile: false,
  observation: false,
};

function visibleLastDay(period: CyclePeriodInput, today: number): number {
  const last = periodLastDay(period);
  if (last !== Number.POSITIVE_INFINITY) {
    return last;
  }

  return Math.min(today, period.startDate + STALE_OPEN_PERIOD_DAYS * MS_PER_SOLAR_DAY);
}

export function calendarMarkers(input: {
  periods: CyclePeriodInput[];
  dayLogs: CycleDayLogDto[];
  timeline: CycleTimeline | null;
  today: number;
}): (day: number) => DayMarkers {
  const { periods, dayLogs, timeline, today } = input;
  const logs = new Map(dayLogs.map((l) => [l.date, l]));
  const { prediction, fertileEstimate } = timeline ?? { prediction: null, fertileEstimate: null };
  const showWindow =
    prediction != null &&
    (prediction.state === 'upcoming' || prediction.state === 'window') &&
    prediction.earliest != null &&
    prediction.latest != null;

  return (day) => {
    const log = logs.get(day);
    const period = periods.some((p) => day >= p.startDate && day <= visibleLastDay(p, today));
    const bleeding = log && isBleeding(log.bleeding) ? log.bleeding : null;
    const logged = period || bleeding != null;

    return {
      period,
      bleeding,
      predicted:
        !logged &&
        showWindow &&
        day > today - MS_PER_SOLAR_DAY &&
        day >= prediction!.earliest! &&
        day <= prediction!.latest!,
      fertile: !!fertileEstimate && day >= fertileEstimate.start && day <= fertileEstimate.end,
      observation:
        !!log &&
        (log.symptoms.length > 0 ||
          log.noSymptoms ||
          log.pain != null ||
          log.energy != null ||
          log.note.trim() !== ''),
    };
  };
}

export type MarkerDescriptor =
  | { kind: 'period' }
  | { kind: 'bleeding'; level: BleedingLevel }
  | { kind: 'predicted' }
  | { kind: 'fertile' }
  | { kind: 'observation' };

export function describeMarkers(markers: DayMarkers): MarkerDescriptor[] {
  const out: MarkerDescriptor[] = [];
  if (markers.bleeding) {
    out.push({ kind: 'bleeding', level: markers.bleeding });
  }

  if (markers.period && !markers.bleeding) {
    out.push({ kind: 'period' });
  }

  if (markers.predicted) {
    out.push({ kind: 'predicted' });
  }

  if (markers.fertile) {
    out.push({ kind: 'fertile' });
  }

  if (markers.observation) {
    out.push({ kind: 'observation' });
  }

  return out;
}
