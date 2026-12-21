import type { TFunction } from 'i18next';

import { Platform } from 'react-native';

import {
  buildSummaryCopy,
  exportDayLogsCsv,
  shareAppointmentSummary,
} from '@/services/cycleExport';
import * as appointmentSummary from '@/utils/cycle/appointmentSummary';
import { computePredictionStats } from '@/utils/cycle/cycleStats';
import { blankDayLog } from '@/utils/cycle/dayLog';
import { shareTextFile } from '@/utils/file';
import { printHtmlDocument } from '@/utils/printHtmlDocument';
import * as Print from 'expo-print';

jest.mock('expo-print', () => ({
  printAsync: jest.fn(),
  printToFileAsync: jest.fn(async () => ({ uri: 'file://summary.pdf' })),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('@/utils/file', () => ({ shareTextFile: jest.fn() }));
jest.mock('@/utils/printHtmlDocument', () => ({ printHtmlDocument: jest.fn(async () => {}) }));
jest.mock('@/components/cycle/ContextFields', () => ({
  contraceptionTitleKey: (s: string) => s,
  lifeStageTitleKey: (s: string) => s,
}));
const date = (d: number) => new Date(2024, 0, d).getTime();
const t = ((key: string, values?: { first: string; second: string }) =>
  key === 'common.joinDot' && values ? `${values.first} · ${values.second}` : key) as TFunction;

it('exports through the current local day without deleting future logs or moods', async () => {
  const localDay = (day: number, hour = 0, minute = 0) =>
    new Date(2026, 2, day, hour, minute).getTime();
  const dayLogs = [
    { ...blankDayLog(localDay(30)), id: 'future', timezone: '', note: 'Tomorrow note' },
    { ...blankDayLog(localDay(29)), id: 'today', timezone: '', note: 'Today note' },
    { ...blankDayLog(localDay(28, 23, 45)), id: 'past', timezone: '', note: 'Past note' },
  ];
  const moods = [
    { date: localDay(29), value: 0 },
    { date: localDay(31), value: 4 },
  ];
  const share = jest.mocked(shareTextFile);

  jest.useFakeTimers();
  try {
    share.mockClear();
    jest.setSystemTime(localDay(29, 0, 1));
    await exportDayLogsCsv(dayLogs, moods);

    expect(share).toHaveBeenLastCalledWith(
      expect.stringMatching(/-musclog-cycle-days\.csv$/),
      expect.stringContaining('2026-03-29,,,,false,,Today note,0,,[]'),
      'text/csv'
    );
    const firstCsv = share.mock.lastCall![1];
    expect(firstCsv).toContain('2026-03-28,,,,false,,Past note,,,[]');
    expect(firstCsv).not.toContain('2026-03-30');
    expect(firstCsv).not.toContain('2026-03-31');

    jest.setSystemTime(localDay(30));
    await exportDayLogsCsv(dayLogs, moods);

    const nextCsv = share.mock.lastCall![1];
    expect(nextCsv).toContain('2026-03-30,,,,false,,Tomorrow note,,,[]');
    expect(nextCsv).not.toContain('2026-03-31');

    jest.setSystemTime(localDay(31));
    await exportDayLogsCsv(dayLogs, moods);

    expect(share.mock.lastCall![1]).toContain('2026-03-31,,,,false,,,4,,[]');
  } finally {
    jest.useRealTimers();
  }
});

it('includes same-day legacy log timestamps even when the local day is 25 hours', async () => {
  // In Europe/Amsterdam, this local day spans the fall DST change.
  const dayLogs = [
    {
      ...blankDayLog(new Date(2026, 9, 25, 23, 30).getTime()),
      id: 'late',
      timezone: '',
      note: 'Late on the same calendar day',
    },
  ];
  const share = jest.mocked(shareTextFile);

  jest.useFakeTimers();
  try {
    share.mockClear();
    jest.setSystemTime(new Date(2026, 9, 25, 0, 1));
    await exportDayLogsCsv(dayLogs);

    expect(share.mock.lastCall![1]).toContain('2026-10-25,,,,false,,Late on the same calendar day');
  } finally {
    jest.useRealTimers();
  }
});

it('includes shared mood and archived custom observations in the selected appointment range', () => {
  const input = {
    from: date(2),
    periods: [],
    history: [],
    contexts: [],
    stats: computePredictionStats([]),
    moods: [
      { date: date(1), value: 4 },
      { date: date(2), value: 0 },
    ],
    dayLogs: [
      {
        ...blankDayLog(date(2)),
        id: 'd',
        timezone: '+00:00',
        observations: {
          sex: false,
          custom: { archived: 0 },
          customLabels: { archived: '<Personal field>' },
        },
      },
    ],
  };
  const copy = buildSummaryCopy(t, 'en-US', input, 3, date(10));
  const lines = copy.observationLines!.join('\n');
  expect(lines).toContain('bodyMetrics.addEntry.moods.0');
  expect(lines).not.toContain('bodyMetrics.addEntry.moods.4');
  expect(lines).toContain('<Personal field>: 0');
  expect(lines).toContain('common.no');
  expect(lines).not.toContain('customLabels');
  const html = appointmentSummary.buildAppointmentSummaryHtml(input, copy);
  expect(html).toContain('&lt;Personal field&gt;');
  expect(html).not.toContain('<Personal field>');
});

it('uses the translated detail order in appointment summaries', () => {
  const reversed = ((key: string, values?: { first: string; second: string }) =>
    key === 'common.joinDot' && values ? `${values.second} / ${values.first}` : key) as TFunction;
  const input = {
    from: date(2),
    periods: [],
    history: [],
    contexts: [],
    stats: computePredictionStats([]),
    dayLogs: [],
    moods: [{ date: date(2), value: 0 }],
  };
  const copy = buildSummaryCopy(reversed, 'en-US', input, 3, date(10));
  expect(copy.observationLines![0]).toMatch(
    /^cycle\.personalize\.goals\.mood: bodyMetrics\.addEntry\.moods\.0 \/ /
  );
  expect(copy.joinDetails!('first', 'second')).toBe('second / first');
});

it('clamps end-of-month ranges to the last day of the target month', async () => {
  const spy = jest.spyOn(appointmentSummary, 'buildAppointmentSummaryHtml');
  const may31 = new Date(2025, 4, 31, 15, 30).getTime();
  const feb28Start = new Date(2025, 1, 28, 0, 0, 0, 0).getTime();

  await shareAppointmentSummary({
    t,
    locale: 'en-US',
    months: 3,
    nowMs: may31,
    data: {
      periods: [],
      history: [],
      contexts: [],
      stats: computePredictionStats([]),
      dayLogs: [],
    },
  });

  expect(spy).toHaveBeenCalledTimes(1);
  expect(spy.mock.calls[0][0].from).toBe(feb28Start);
  spy.mockRestore();
});

it('prints the generated report itself on web instead of the page that is open', async () => {
  jest.clearAllMocks();
  const spy = jest.spyOn(appointmentSummary, 'buildAppointmentSummaryHtml');
  const platform = jest.replaceProperty(Platform, 'OS', 'web');

  try {
    await shareAppointmentSummary({
      t,
      locale: 'en-US',
      months: 3,
      nowMs: date(20),
      data: {
        periods: [],
        history: [],
        contexts: [],
        stats: computePredictionStats([]),
        dayLogs: [],
      },
    });

    const html = spy.mock.results[0].value as string;
    expect(printHtmlDocument).toHaveBeenCalledWith(html);
    expect(Print.printAsync).not.toHaveBeenCalled();
    expect(Print.printToFileAsync).not.toHaveBeenCalled();
  } finally {
    platform.restore();
    spy.mockRestore();
  }
});
