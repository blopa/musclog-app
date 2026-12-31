import { DIARY_DAY, foodBucket, FOODS } from '../../../../utils/cloud/documentKeys';
import { type DocumentRows, EATEN_GRAMS, type SyncRow } from '../../../../utils/cloud/documentRows';
import { isMealPrepGroupId } from '../../../../utils/mealPrepGroupId';
import { MEAL_TYPE_ORDER, type MealType } from '../../../../utils/mealTypes';
import { amountPer100g } from '../../../../utils/per100g';
import { offsetMinutesToTimezone } from '../../../../utils/timezoneOffset';
import { dayAt, instantAt, offsetMinutesAt, timeAt } from '../calendarDay';
import type { DocumentStore } from '../documentStore';
import { foodEntryId } from './entryId';
import type { FoodNutrients, KnownFood } from './foods';
import { changedAt, figure, isLive, oneDecimal, VIA_ASSISTANT, wallClock, words } from '../rows';
import { missingEntry, ToolError } from './toolError';

export const MEALS = MEAL_TYPE_ORDER;

const LOGS = 'nutrition_logs';
const REPEAT_WINDOW_MS = 60_000;

export interface EatenNutrients {
  calories: number;
  protein: number;
  netCarbs: number;
  fat: number;
  fiber: number;
}

export interface EstimatedFood extends EatenNutrients {
  name: string;
  grams: number;
}

export type FoodToLog = { estimate: EstimatedFood } | { food: KnownFood; amount: number };

export interface LoggedFood extends EatenNutrients {
  entryId: string;
  name: string;
  meal: string;
  time: string;
  grams?: number;
  servings?: number;
  mealName?: string;
}

export interface FoodsToLog {
  foods: FoodToLog[];
  meal: MealType;
  day?: string;
  time?: string;
}

export interface LogResult {
  day: string;
  entries: (LoggedFood & { alreadyLogged: boolean })[];
}

export interface DaySummary {
  day: string;
  entries: LoggedFood[];
  totals: EatenNutrients;
}

export interface FoodChange extends Partial<EatenNutrients> {
  grams?: number;
  servings?: number;
  meal?: MealType;
  day?: string;
  time?: string;
}

const NUTRIENTS = ['calories', 'protein', 'netCarbs', 'fat', 'fiber'] as const;

const isPerServing = (row: SyncRow): boolean => row.snapshot_basis === 'per_serving';

function gramsOf(row: SyncRow): number {
  return figure(row, row.portion_id == null ? 'amount' : EATEN_GRAMS);
}

function eatenNutrients(row: SyncRow): EatenNutrients {
  const factor = isPerServing(row) ? figure(row, 'amount') : gramsOf(row) / 100;
  const carbs = figure(row, 'logged_carbs');
  const fiber = figure(row, 'logged_fiber');

  return {
    calories: figure(row, 'logged_calories') * factor,
    protein: figure(row, 'logged_protein') * factor,
    netCarbs: Math.max(0, carbs - fiber) * factor,
    fat: figure(row, 'logged_fat') * factor,
    fiber: fiber * factor,
  };
}

export const sumOf = (eaten: readonly EatenNutrients[]): EatenNutrients => ({
  calories: eaten.reduce((sum, { calories }) => sum + calories, 0),
  protein: eaten.reduce((sum, { protein }) => sum + protein, 0),
  netCarbs: eaten.reduce((sum, { netCarbs }) => sum + netCarbs, 0),
  fat: eaten.reduce((sum, { fat }) => sum + fat, 0),
  fiber: eaten.reduce((sum, { fiber }) => sum + fiber, 0),
});

export const rounded = ({ calories, protein, netCarbs, fat, fiber }: EatenNutrients) => ({
  calories: oneDecimal(calories),
  protein: oneDecimal(protein),
  netCarbs: oneDecimal(netCarbs),
  fat: oneDecimal(fat),
  fiber: oneDecimal(fiber),
});

export const liveLogs = (rows: DocumentRows): SyncRow[] => (rows[LOGS] ?? []).filter(isLive);
export const dayTotals = (rows: DocumentRows): EatenNutrients =>
  sumOf(liveLogs(rows).map(eatenNutrients));

function described(row: SyncRow, day: string): LoggedFood {
  return {
    entryId: foodEntryId(day, row.id),
    name: words(row, 'logged_food_name'),
    ...(row.logged_meal_name ? { mealName: words(row, 'logged_meal_name') } : {}),
    meal: words(row, 'type'),
    time: wallClock(row, 'date').time,
    ...(isPerServing(row)
      ? { servings: oneDecimal(figure(row, 'amount')) }
      : { grams: oneDecimal(gramsOf(row)) }),
    ...rounded(eatenNutrients(row)),
  };
}

export function describeDay(day: string, rows: DocumentRows): DaySummary {
  return {
    day,
    entries: liveLogs(rows)
      .sort((a, b) => Number(a.date) - Number(b.date))
      .map((row) => described(row, day)),
    totals: rounded(dayTotals(rows)),
  };
}

const loggedColumns = ({ calories, protein, carbs, fat, fiber }: FoodNutrients) => ({
  logged_calories: calories,
  logged_protein: protein,
  logged_carbs: carbs,
  logged_fat: fat,
  logged_fiber: fiber,
});

interface NewEntry {
  food?: SyncRow;
  log: SyncRow;
}

type LogStamp = { type: MealType; date: number; timezone: string; now: number };

function newEntry(wanted: FoodToLog, { type, date, timezone, now }: LogStamp): NewEntry {
  const stamps = { created_at: now, updated_at: now, via: VIA_ASSISTANT };
  const log = { id: crypto.randomUUID(), type, date, timezone, ...stamps };

  if ('food' in wanted) {
    const { food, amount } = wanted;
    const extras = Object.fromEntries(
      Object.entries(food.extras).filter(([, value]) => value != null)
    );

    return {
      log: {
        ...log,
        ...extras,
        food_id: food.id,
        amount,
        ...(food.servingId ? { portion_id: food.servingId } : {}),
        logged_food_name: food.name,
        ...loggedColumns(food),
        snapshot_basis: food.isPerServing ? 'per_serving' : 'per_100g',
      },
    };
  }

  const { name, grams, netCarbs, ...eaten } = wanted.estimate;
  const nutrients: FoodNutrients = {
    calories: amountPer100g(eaten.calories, grams),
    protein: amountPer100g(eaten.protein, grams),
    carbs: amountPer100g(netCarbs, grams) + amountPer100g(eaten.fiber, grams),
    fat: amountPer100g(eaten.fat, grams),
    fiber: amountPer100g(eaten.fiber, grams),
  };
  const foodId = crypto.randomUUID();

  return {
    food: {
      id: foodId,
      is_ai_generated: true,
      name,
      ...nutrients,
      is_favorite: false,
      ...stamps,
    },
    log: {
      ...log,
      food_id: foodId,
      amount: grams,
      logged_food_name: name,
      ...loggedColumns(nutrients),
      snapshot_basis: 'per_100g',
    },
  };
}

const REPEATED_COLUMNS = [
  'type',
  'amount',
  'logged_food_name',
  'logged_calories',
  'logged_protein',
  'logged_carbs',
  'logged_fat',
  'logged_fiber',
];

const isRepeat = (row: SyncRow, added: SyncRow) =>
  isLive(row) &&
  Number(added.created_at) - Number(row.created_at) < REPEAT_WINDOW_MS &&
  Math.abs(Number(added.date) - Number(row.date)) <= REPEAT_WINDOW_MS &&
  REPEATED_COLUMNS.every((column) => row[column] === added[column]);

const withRows = (rows: DocumentRows, table: string, added: SyncRow[]): DocumentRows | null =>
  added.length > 0 ? { ...rows, [table]: [...(rows[table] ?? []), ...added] } : null;

const foodBuckets = (foods: SyncRow[]) => [...new Set(foods.map(({ id }) => foodBucket(id)))];

function changedAmount(row: SyncRow, { grams, servings }: FoodChange): Partial<SyncRow> {
  if (grams === undefined && servings === undefined) {
    return {};
  }

  if (isPerServing(row)) {
    if (servings === undefined) {
      throw new ToolError('This food is counted in servings: send servings instead of grams.');
    }

    return { amount: servings };
  }

  if (grams === undefined) {
    throw new ToolError('This food is weighed: send grams instead of servings.');
  }

  return {
    amount: grams,
    portion_id: undefined,
    [EATEN_GRAMS]: undefined,
    entered_unit: undefined,
    entered_amount: undefined,
  };
}

function changedNutrients(row: SyncRow, change: FoodChange): Partial<SyncRow> {
  if (NUTRIENTS.every((nutrient) => change[nutrient] === undefined)) {
    return {};
  }

  const amount = isPerServing(row) ? figure(row, 'amount') : gramsOf(row) / 100;

  if (amount === 0) {
    throw new ToolError('This entry has no amount yet: send grams or servings too.');
  }

  const eaten = eatenNutrients(row);
  const stated = (nutrient: (typeof NUTRIENTS)[number]) =>
    (change[nutrient] ?? eaten[nutrient]) / amount;

  return loggedColumns({
    calories: stated('calories'),
    protein: stated('protein'),
    carbs: stated('netCarbs') + stated('fiber'),
    fat: stated('fat'),
    fiber: stated('fiber'),
  });
}

export class Diary {
  constructor(
    private readonly timeZone: string,
    private readonly documents: Pick<DocumentStore, 'read' | 'save'>,
    private readonly now: () => number
  ) {}

  today(): string {
    return dayAt(this.timeZone, this.now());
  }

  async log({ foods, meal, day, time }: FoodsToLog): Promise<LogResult> {
    const now = this.now();
    const loggedDay = day ?? this.today();
    const when = this.at(loggedDay, time ?? timeAt(this.timeZone, now));
    const added = foods.map((food) => newEntry(food, { type: meal, ...when, now }));
    let entries: { log: SyncRow; food?: SyncRow; isNew: boolean }[] = [];
    const markRepeats = (current: DocumentRows) => {
      const unmatched = [...(current[LOGS] ?? [])];
      entries = added.map((entry) => {
        const at = unmatched.findIndex((candidate) => isRepeat(candidate, entry.log));
        const [repeated] = at === -1 ? [] : unmatched.splice(at, 1);
        return repeated ? { log: repeated, isNew: false } : { ...entry, isNew: true };
      });

      return entries.filter(({ isNew }) => isNew).map(({ log }) => log);
    };
    await this.documents.save([
      {
        address: { kind: DIARY_DAY, key: loggedDay },
        revise: (current) => withRows(current, LOGS, markRepeats(current)),
      },
      ...foodBuckets(added.flatMap(({ food }) => food ?? [])).map((key) => ({
        address: { kind: FOODS, key },
        revise: (current: DocumentRows) =>
          withRows(
            current,
            'foods',
            entries.flatMap(({ food }) => (food && foodBucket(food.id) === key ? food : []))
          ),
      })),
    ]);

    return {
      day: loggedDay,
      entries: entries.map(({ log, isNew }) => ({
        ...described(log, loggedDay),
        alreadyLogged: !isNew,
      })),
    };
  }

  async change(
    { day, id }: { day: string; id: string },
    change: FoodChange
  ): Promise<LoggedFood & { day: string }> {
    const newDay = change.day ?? day;
    let changed: SyncRow | undefined;
    const revise = (current: DocumentRows): DocumentRows => {
      const row = this.changeable(current, id);
      const sized = { ...row, ...changedAmount(row, change) } as SyncRow;
      const next = {
        ...sized,
        ...changedNutrients(sized, change),
        ...(change.meal ? { type: change.meal } : {}),
        ...(change.day || change.time
          ? this.at(newDay, change.time ?? wallClock(row, 'date').time)
          : {}),
        updated_at: changedAt(row, this.now()),
      } as SyncRow;
      changed = next;

      return replaceLog(
        current,
        newDay === day ? next : { id, updated_at: next.updated_at, gone: 'moved' }
      );
    };
    await this.documents.save([
      { address: { kind: DIARY_DAY, key: day }, revise },
      ...(newDay === day
        ? []
        : [
            {
              address: { kind: DIARY_DAY, key: newDay },
              revise: (current: DocumentRows) => replaceLog(current, changed as SyncRow),
            },
          ]),
    ]);

    return { day: newDay, ...described(changed as unknown as SyncRow, newDay) };
  }

  async delete({ day, id }: { day: string; id: string }): Promise<LoggedFood> {
    let deleted: SyncRow | undefined;
    await this.documents.save([
      {
        address: { kind: DIARY_DAY, key: day },
        revise: (current) => {
          deleted = this.changeable(current, id);

          return replaceLog(current, {
            id,
            updated_at: changedAt(deleted, this.now()),
            gone: 'deleted',
          });
        },
      },
    ]);

    return described(deleted as unknown as SyncRow, day);
  }

  private at(day: string, time: string): { date: number; timezone: string } {
    const date = instantAt(this.timeZone, day, time);
    return { date, timezone: offsetMinutesToTimezone(offsetMinutesAt(this.timeZone, date)) };
  }

  private changeable(current: DocumentRows, id: string): SyncRow {
    const row = liveLogs(current).find((candidate) => candidate.id === id);

    if (!row) {
      throw missingEntry();
    }

    if (isMealPrepGroupId(words(row, 'group_id'))) {
      throw new ToolError(
        'This entry comes from a prepared meal, whose portions Musclog counts. It can only be changed in the app.'
      );
    }

    return row;
  }
}

const replaceLog = (rows: DocumentRows, row: SyncRow): DocumentRows => ({
  ...rows,
  [LOGS]: [...(rows[LOGS] ?? []).filter(({ id }) => id !== row.id), row],
});
