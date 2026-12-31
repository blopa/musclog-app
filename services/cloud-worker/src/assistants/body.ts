import RULES from '../../../../data/rules/nutrition.json';
import { BODY_MONTH, monthOfDay } from '../../../../utils/cloud/documentKeys';
import type { DocumentRows, SyncRow } from '../../../../utils/cloud/documentRows';
import { offsetMinutesToTimezone } from '../../../../utils/timezoneOffset';
import { instantAt, offsetMinutesAt } from '../calendarDay';
import type { DocumentStore } from '../documentStore';
import { changeRow, type DatedTable, deleteRow, withRow } from './datedRows';
import { weightEntryId } from './entryId';
import { changedAt, figure, isLive, VIA_ASSISTANT, wallClock } from '../rows';
import { missingEntry, ToolError } from './toolError';

const METRICS = 'user_metrics';
const WEIGHT = 'weight';
const REPEAT_WINDOW_MS = 60_000;
const { min: LIGHTEST_KG, max: HEAVIEST_KG } = RULES.bodyLimits.weightKg;

export interface WeighIn {
  entryId: string;
  day: string;
  kg: number;
  measuredAt: number;
}

export interface MonthEntry {
  month: string;
  id: string;
}

const describe = (row: SyncRow, month: string): WeighIn => ({
  entryId: weightEntryId(month, row.id),
  day: wallClock(row, 'date').day,
  kg: figure(row, 'value'),
  measuredAt: Number(row.date),
});

export const weighInsIn = (month: string, rows: DocumentRows): WeighIn[] =>
  (rows[METRICS] ?? [])
    .filter((row) => isLive(row) && row.type === WEIGHT)
    .map((row) => describe(row, month))
    .sort((a, b) => a.measuredAt - b.measuredAt);

export const fastedDaysIn = (rows: DocumentRows): string[] =>
  (rows.fasted_days ?? []).filter(isLive).map((row) => wallClock(row, 'date').day);

function plausible(kg: number): number {
  if (kg < LIGHTEST_KG || kg > HEAVIEST_KG) {
    throw new ToolError(
      `Musclog accepts a body weight between ${LIGHTEST_KG} and ${HEAVIEST_KG} kg. Check the number and the unit with the person.`
    );
  }

  return kg;
}

function changeable(current: DocumentRows, id: string): SyncRow {
  const row = (current[METRICS] ?? []).find((candidate) => candidate.id === id);

  if (!row || !isLive(row) || row.type !== WEIGHT) {
    throw missingEntry();
  }

  return row;
}

const WEIGH_INS: DatedTable = { kind: BODY_MONTH, table: METRICS, find: changeable };

export class Body {
  constructor(
    private readonly timeZone: string,
    private readonly documents: Pick<DocumentStore, 'saveTogether'>,
    private readonly now: () => number
  ) {}

  async logWeight(kg: number, day: string): Promise<WeighIn & { alreadyLogged: boolean }> {
    const now = this.now();
    const added: SyncRow = {
      id: crypto.randomUUID(),
      type: WEIGHT,
      value: plausible(kg),
      unit: 'kg',
      ...this.startOf(day),
      created_at: now,
      updated_at: now,
      via: VIA_ASSISTANT,
    };
    const month = monthOfDay(day);
    let logged = added;
    await this.documents.saveTogether([
      {
        address: { kind: BODY_MONTH, key: month },
        revise: (current) => {
          const repeated = (current[METRICS] ?? []).find(
            (row) =>
              isLive(row) &&
              row.type === WEIGHT &&
              row.value === added.value &&
              row.date === added.date &&
              now - Number(row.created_at) < REPEAT_WINDOW_MS
          );
          logged = repeated ?? added;

          return repeated ? null : withRow(current, METRICS, added);
        },
      },
    ]);

    return { ...describe(logged, month), alreadyLogged: logged !== added };
  }

  async change(
    { month, id }: MonthEntry,
    { kg, day }: { kg?: number; day?: string }
  ): Promise<WeighIn> {
    const newMonth = day ? monthOfDay(day) : month;
    const changed = await changeRow(
      this.documents,
      WEIGH_INS,
      { id, from: month, to: newMonth },
      (row) => ({
        ...row,
        ...(kg === undefined ? {} : { value: plausible(kg), unit: 'kg' }),
        ...(day === undefined ? {} : this.startOf(day)),
        updated_at: changedAt(row, this.now()),
      })
    );

    return describe(changed, newMonth);
  }

  async delete({ month, id }: MonthEntry): Promise<WeighIn> {
    const deleted = await deleteRow(this.documents, WEIGH_INS, { id, from: month }, this.now());

    return describe(deleted, month);
  }

  private startOf(day: string): { date: number; timezone: string } {
    const date = instantAt(this.timeZone, day, '00:00');
    return { date, timezone: offsetMinutesToTimezone(offsetMinutesAt(this.timeZone, date)) };
  }
}
