import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';

import { type DocumentAddress, DocumentCipher } from '../src/documentCipher';
import { DocumentStore } from '../src/documentStore';
import { newAccount } from './fakes/accountRow';
import { countingDb } from './fakes/countingDb';
import { diaryDay, Dice, workoutSession } from './fakes/history';

const DAYS = 90;
const SESSIONS_PER_WEEK = 4;
const ACTIVE_SYNCS_PER_DAY = 12;

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

async function storedBytes(kind: string, contents: unknown[]): Promise<number> {
  const cipher = new DocumentCipher(env.DOCUMENT_KEY_SECRET, 'sizes');
  const bodies = await Promise.all(
    contents.map((content, index) => cipher.seal({ kind, key: String(index) }, content))
  );

  return average(bodies.map((body) => body.byteLength));
}

async function rowsWritten(address: DocumentAddress): Promise<{ first: number; later: number }> {
  const counting = countingDb(env.DB);
  const store = new DocumentStore(counting.db, env.DOCUMENT_KEY_SECRET, await newAccount());
  const write = (updatedAt: number) =>
    store.save([{ address, revise: () => ({ logs: [{ id: 'oats', updated_at: updatedAt }] }) }]);

  await write(1);
  const first = counting.rowsWritten();
  counting.reset();
  await write(2);

  return { first, later: counting.rowsWritten() };
}

describe('free plan arithmetic', () => {
  it('keeps two years of one very active person under 3 MB', async () => {
    const dice = new Dice(7);
    const days = Array.from({ length: DAYS }, (_, day) => diaryDay(dice, day, dice.between(8, 18)));
    const sessions = Array.from({ length: DAYS }, (_, day) => workoutSession(dice, day, 6, 4));
    const day = await storedBytes('diary_day', days);
    const session = await storedBytes('workout', sessions);
    const twoYears = 730 * day + 104 * SESSIONS_PER_WEEK * session;

    console.info(
      `diary day ${Math.round(day)} B (plain ${Math.round(average(days.map((d) => JSON.stringify(d).length)))} B), ` +
        `24-set workout ${Math.round(session)} B (plain ${Math.round(average(sessions.map((s) => JSON.stringify(s).length)))} B), ` +
        `two years ${(twoYears / 1e6).toFixed(2)} MB`
    );
    expect(twoYears).toBeLessThan(3e6);
  });

  it('writes few rows per saved document', async () => {
    const { first, later } = await rowsWritten({ kind: 'diary_day', key: '2026-01-01' });

    console.info(
      `rows written: new document ${first}, changed document ${later}; ` +
        `${ACTIVE_SYNCS_PER_DAY} syncs a day ${first + (ACTIVE_SYNCS_PER_DAY - 1) * later}, ` +
        `two years of history ${first * (730 + 104 * SESSIONS_PER_WEEK)}`
    );
    expect(first).toBeLessThanOrEqual(3);
    expect(later).toBeLessThanOrEqual(3);
  });
});
