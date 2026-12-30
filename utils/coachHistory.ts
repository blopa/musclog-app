import { prompts, promptText } from '@/utils/promptText';
import { weekdayLabel } from '@/utils/weekdayLabel';

export const VERBATIM_TURNS = 12;

export const HISTORY_WINDOW_TURNS = 30;

export const OLD_TURN_MAX_CHARS = 280;

export const LONG_PAUSE_MS = 12 * 60 * 60 * 1000;

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatLocalDateTime(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${weekdayLabel(d.getDay())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function describePause(ms: number): string {
  const { pause } = prompts.history;
  const plural = (count: number, one: string, many: string) =>
    promptText(count === 1 ? one : many, { count });
  if (ms < 2 * MS_PER_DAY) {
    return plural(Math.max(1, Math.round(ms / MS_PER_HOUR)), pause.oneHour, pause.manyHours);
  }

  const days = Math.round(ms / MS_PER_DAY);
  if (days < 14) {
    return plural(days, pause.oneDay, pause.manyDays);
  }

  if (days < 60) {
    return plural(Math.round(days / 7), pause.oneWeek, pause.manyWeeks);
  }

  return plural(Math.round(days / 30), pause.oneMonth, pause.manyMonths);
}

export function timeTag(at: number, previousAt?: number | null): string {
  const base = formatLocalDateTime(at);
  if (previousAt != null && at - previousAt >= LONG_PAUSE_MS) {
    return promptText(prompts.history.pause.timeTag, {
      time: base,
      pause: describePause(at - previousAt),
    });
  }

  return `[${base}]`;
}

const LEADING_TIME_TAG =
  /^\s*\[\d{4}-\d{2}-\d{2}(?: [^\d\s\]]{1,5})? \d{1,2}:\d{2}(?:\s*[·|,–-][^\]\n]{0,80})?\]\s*/;

const PARTIAL_TIME_TAG = /^\s*\[(?:\d[^\]\n]{0,100}|[\d: A-Za-z·|,–-]{0,100})$/;

export function stripLeadingTimeTags(text: string): string {
  let rest = text;
  while (LEADING_TIME_TAG.test(rest)) {
    rest = rest.replace(LEADING_TIME_TAG, '');
  }

  return rest;
}

export function streamableReplyText(text: string): string {
  return PARTIAL_TIME_TAG.test(text) ? '' : stripLeadingTimeTags(text);
}

export function withoutCopiedTimeTags<T extends { role: string; content: string }>(
  history: readonly T[]
): T[] {
  return history.map((turn) =>
    turn.role === 'coach' ? { ...turn, content: stripLeadingTimeTags(turn.content) } : turn
  );
}

export function shortenForHistory(text: string, maxChars: number = OLD_TURN_MAX_CHARS): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= maxChars) {
    return flat;
  }

  const head = flat.slice(0, maxChars);
  const sentenceEnd = Math.max(
    head.lastIndexOf('. '),
    head.lastIndexOf('! '),
    head.lastIndexOf('? ')
  );
  if (sentenceEnd >= maxChars * 0.5) {
    return head.slice(0, sentenceEnd + 1);
  }

  const wordEnd = head.lastIndexOf(' ');
  return `${(wordEnd >= maxChars * 0.5 ? head.slice(0, wordEnd) : head).trimEnd()}…`;
}

export type HistoryTurn = {
  role: 'user' | 'coach';
  content: string;
  at?: number;
  workoutLogId?: string;
};

export function tagTurnsWithTime(
  history: readonly HistoryTurn[],
  userMessage: string,
  now: number
): { history: HistoryTurn[]; userMessage: string } {
  const tagged = history.map((turn, index) => {
    if (turn.role !== 'user' || turn.at == null) {
      return { ...turn };
    }

    return { ...turn, content: `${timeTag(turn.at, history[index - 1]?.at)} ${turn.content}` };
  });
  const lastAt = history.length > 0 ? history[history.length - 1].at : undefined;

  return { history: tagged, userMessage: `${timeTag(now, lastAt)} ${userMessage}` };
}

export function isVerbatimTurn(indexFromEnd: number): boolean {
  return indexFromEnd < VERBATIM_TURNS;
}

export function historyText(
  message: string,
  summarizedMessage: string | null | undefined,
  indexFromEnd: number
): string {
  if (isVerbatimTurn(indexFromEnd)) {
    return message;
  }

  return summarizedMessage?.trim() ? summarizedMessage : shortenForHistory(message);
}
