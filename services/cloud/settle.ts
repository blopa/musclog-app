import { type Model, Q } from '@nozbe/watermelondb';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type UserMetric from '@/database/models/UserMetric';
import { openRow, type TableRow } from '@/database/portableRows';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import {
  chunked,
  fetchByIds,
  fetchRawByIds,
  MAX_BATCH_OPERATIONS,
  MAX_QUERY_IDS,
} from '@/database/queryByIds';
import { readRows } from '@/database/quietWrites';
import { readWeighInCandidates } from '@/database/services/weighInTwins';
import { HC_SENTINEL_FOOD_SOURCE } from '@/services/healthConnectConstants';
import { dayAtOffset } from '@/utils/cloud/documentKeys';
import { STEPS_METRIC_TYPE, type SyncedTableName } from '@/utils/cloud/syncedTables';
import { nutritionRules } from '@/utils/rules/nutrition';
import { findMatchingMetric, matchKindOf } from '@/utils/scales/weighInMatch';
import { parseTimezoneOffsetMinutes } from '@/utils/timezoneOffset';

import type { AppliedRow } from './inbox';
import { type Ledger, NOWHERE } from './ledger';

type Compare = (a: TableRow, b: TableRow) => number;

interface Ending {
  row: TableRow;
  at: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const isLive = Q.where('deleted_at', Q.eq(null));
const isOpen = Q.where('effective_until', Q.eq(null));
const idOf = (row: TableRow): string => String(row.id);
const byId: Compare = (a, b) => (idOf(a) < idOf(b) ? -1 : 1);

const newestBy =
  (column: string): Compare =>
  (a, b) =>
    Number(b[column]) - Number(a[column]) || byId(a, b);
const oldestFirst: Compare = (a, b) => Number(a.created_at) - Number(b.created_at) || byId(a, b);

const localDay = (row: TableRow, column: string): string =>
  dayAtOffset(Number(row[column]), parseTimezoneOffsetMinutes(String(row.timezone ?? '')) ?? 0);

function groupedBy(rows: TableRow[], key: (row: TableRow) => string): TableRow[][] {
  const groups = new Map<string, TableRow[]>();

  for (const row of rows) {
    groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
  }

  return [...groups.values()].filter((group) => group.length > 1);
}

const ONE_ROW_PER: readonly {
  table: SyncedTableName;
  column: string;
  key: (row: TableRow) => string;
}[] = [
  { table: 'food_aliases', column: 'alias', key: ({ alias }) => String(alias) },
  {
    table: 'exercise_restrictions',
    column: 'exercise_id',
    key: ({ exercise_id }) => String(exercise_id),
  },
  {
    table: 'exercise_user_settings',
    column: 'exercise_id',
    key: ({ exercise_id }) => String(exercise_id),
  },
  {
    table: 'food_food_portions',
    column: 'food_id',
    key: ({ food_id, food_portion_id }) => `${String(food_id)}|${String(food_portion_id)}`,
  },
];

async function soften(table: SyncedTableName, ids: readonly string[]): Promise<AppliedRow[]> {
  await update(table, ids, (record, now) =>
    prepareSoftDelete(record as Parameters<typeof prepareSoftDelete>[0], now)
  );
  return ids.map((id) => ({ table, id, change: 'deleted', isFromAssistant: false }));
}

async function end(table: SyncedTableName, endings: readonly Ending[]): Promise<void> {
  const until = new Map(endings.map(({ row, at }) => [idOf(row), at]));
  await update(table, [...until.keys()], (record, now) =>
    record.prepareUpdate((draft) => {
      Object.assign(draft, { effectiveUntil: until.get(record.id), updatedAt: now });
    })
  );
}

async function update(
  table: SyncedTableName,
  ids: readonly string[],
  prepare: (record: Model, now: number) => Model
): Promise<void> {
  if (ids.length === 0) {
    return;
  }

  await database.write(async () => {
    const records = await fetchByIds<Model>(table, 'id', ids);
    const now = Date.now();

    for (const batch of chunked(records, MAX_BATCH_OPERATIONS)) {
      await commitPrepared(database, batch, () => batch.map((record) => prepare(record, now)));
    }
  });
}

export class Settlement {
  private readonly arrived = new Map<SyncedTableName, Set<string>>();

  constructor(
    private readonly ledger: Ledger,
    private readonly isJoining: boolean
  ) {}

  note(applied: readonly AppliedRow[]): void {
    for (const { table, id, change } of applied) {
      if (change !== 'deleted') {
        this.arrived.set(table, (this.arrived.get(table) ?? new Set()).add(id));
      }
    }
  }

  async run(): Promise<AppliedRow[]> {
    const retired: AppliedRow[] = [];

    for (const { table, column, key } of ONE_ROW_PER) {
      const rows = await this.neighbours(table, column);
      retired.push(...(await soften(table, this.surplus(rows, key, newestBy('updated_at')))));
    }

    retired.push(...(await this.settleReviews()));
    retired.push(...(await this.settleSteps()));
    retired.push(...(await this.settleWeighIns()));
    retired.push(...(await this.settleSameInstant()));
    retired.push(...(await this.settleHealthImports()));
    await this.settleGoals();
    await this.settleTargetPeriods();
    await this.settleExerciseGoals();

    return retired;
  }

  private ids(table: SyncedTableName): string[] {
    return [...(this.arrived.get(table) ?? [])];
  }

  private rows(table: SyncedTableName): Promise<TableRow[]> {
    return fetchRawByIds<TableRow>(table, 'id', this.ids(table), isLive);
  }

  private async neighbours(table: SyncedTableName, column: string): Promise<TableRow[]> {
    const rows = await this.rows(table);
    return fetchRawByIds<TableRow>(
      table,
      column,
      rows.map((row) => String(row[column])),
      isLive
    );
  }

  private async atSameInstants(
    table: SyncedTableName,
    rows: TableRow[],
    ...clauses: Q.Clause[]
  ): Promise<TableRow[]> {
    const instants = [...new Set(rows.map(({ date }) => Number(date)))];
    const found: TableRow[] = [];

    for (const chunk of chunked(instants, MAX_QUERY_IDS)) {
      found.push(...(await readRows(table, Q.where('date', Q.oneOf(chunk)), isLive, ...clauses)));
    }

    return found;
  }

  private surplus(rows: TableRow[], key: (row: TableRow) => string, order: Compare): string[] {
    return groupedBy(rows, key).flatMap((group) => [...group].sort(order).slice(1).map(idOf));
  }

  private async settleReviews(): Promise<AppliedRow[]> {
    if (this.ids('weekly_reviews').length === 0) {
      return [];
    }

    return soften(
      'weekly_reviews',
      this.surplus(
        await readRows('weekly_reviews', isLive),
        (row) => localDay(row, 'period_end'),
        newestBy('updated_at')
      )
    );
  }

  private async settleSteps(): Promise<AppliedRow[]> {
    const arrived = (await this.rows('user_metrics')).filter(
      ({ type }) => type === STEPS_METRIC_TYPE
    );

    if (arrived.length === 0) {
      return [];
    }

    const dates = arrived.map(({ date }) => Number(date));
    const rows = await readRows(
      'user_metrics',
      Q.where('type', STEPS_METRIC_TYPE),
      Q.where('date', Q.between(Math.min(...dates) - DAY_MS, Math.max(...dates) + DAY_MS)),
      isLive
    );
    const surplus: string[] = [];

    for (const group of groupedBy(rows, (row) => localDay(row, 'date'))) {
      const opened = await Promise.all(group.map((row) => openRow('user_metrics', row)));
      surplus.push(...opened.sort(newestBy('value')).slice(1).map(idOf));
    }

    return soften('user_metrics', surplus);
  }

  private async settleWeighIns(): Promise<AppliedRow[]> {
    const arrived = await fetchByIds<UserMetric>(
      'user_metrics',
      'id',
      this.ids('user_metrics'),
      isLive,
      Q.where('type', Q.oneOf(['weight', 'body_fat']))
    );
    const retired = new Set<string>();

    for (const metric of arrived) {
      const kind = matchKindOf(metric.type);

      if (kind === null || retired.has(metric.id)) {
        continue;
      }

      const candidates = (await readWeighInCandidates(metric.type, metric.date)).filter(
        ({ id, deleted }) => !deleted && !retired.has(id)
      );
      const own = candidates.find(({ id }) => id === metric.id);
      const others = candidates.filter(({ id }) => id !== metric.id);
      const twin = own && findMatchingMetric(own, others, kind, nutritionRules.scale);

      if (twin) {
        const [, later] = [
          { id: metric.id, at: metric.date },
          { id: twin.id, at: twin.measuredAt },
        ].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
        retired.add(later.id);
      }
    }

    return soften('user_metrics', [...retired]);
  }

  private async settleSameInstant(): Promise<AppliedRow[]> {
    const hasNoOtherRule = ({ type }: TableRow) =>
      type !== STEPS_METRIC_TYPE && matchKindOf(String(type)) === null;
    const arrived = (await this.rows('user_metrics')).filter(hasNoOtherRule);
    const rows = (await this.atSameInstants('user_metrics', arrived)).filter(hasNoOtherRule);
    const suspects = groupedBy(rows, ({ type, date }) => `${String(type)}|${String(date)}`).flat();
    const opened = await Promise.all(suspects.map((row) => openRow('user_metrics', row)));

    return soften(
      'user_metrics',
      this.surplus(
        opened,
        ({ type, date, value, unit }) => JSON.stringify([type, date, value, unit]),
        oldestFirst
      )
    );
  }

  private async settleHealthImports(): Promise<AppliedRow[]> {
    if (this.ids('nutrition_logs').length === 0) {
      return [];
    }

    const imported = (await readRows('foods', Q.where('source', HC_SENTINEL_FOOD_SOURCE))).map(
      idOf
    );
    const arrived = await fetchRawByIds<TableRow>(
      'nutrition_logs',
      'id',
      this.ids('nutrition_logs'),
      isLive,
      Q.where('food_id', Q.oneOf(imported))
    );
    const rows = await this.atSameInstants(
      'nutrition_logs',
      arrived,
      Q.where('food_id', Q.oneOf(imported))
    );
    const suspects = groupedBy(rows, ({ date }) => String(date)).flat();
    const opened = await Promise.all(suspects.map((row) => openRow('nutrition_logs', row)));

    return soften(
      'nutrition_logs',
      this.surplus(
        opened,
        ({ date, logged_food_name, logged_calories }) =>
          JSON.stringify([date, logged_food_name, logged_calories]),
        oldestFirst
      )
    );
  }

  private async settleGoals(): Promise<void> {
    if (this.ids('nutrition_goals').length === 0) {
      return;
    }

    const open = (await readRows('nutrition_goals', isOpen, isLive)).sort(newestBy('created_at'));
    await this.ledger.load('nutrition_goals', open.map(idOf));
    const isTheAccounts = (row: TableRow) =>
      (this.ledger.get('nutrition_goals', idOf(row))?.document ?? NOWHERE) !== NOWHERE;
    const kept = (this.isJoining && open.find(isTheAccounts)) || open[0];
    const now = Date.now();
    await end(
      'nutrition_goals',
      open.filter((row) => row !== kept).map((row) => ({ row, at: now }))
    );
  }

  private async settleTargetPeriods(): Promise<void> {
    const rows = await fetchRawByIds<TableRow>(
      'nutrition_target_periods',
      'nutrition_goal_id',
      (await this.rows('nutrition_target_periods')).map((row) => String(row.nutrition_goal_id)),
      isOpen,
      isLive
    );
    const endings = groupedBy(rows, (row) => String(row.nutrition_goal_id)).flatMap((group) => {
      const [kept, ...rest] = [...group].sort(newestBy('effective_from'));
      return rest.map((row) => ({ row, at: Number(kept.effective_from) }));
    });
    await end('nutrition_target_periods', endings);
  }

  private async settleExerciseGoals(): Promise<void> {
    if (this.ids('exercise_goals').length === 0) {
      return;
    }

    const rows = await readRows(
      'exercise_goals',
      Q.where('goal_type', Q.oneOf(['1rm', 'consistency'])),
      isOpen,
      isLive
    );
    const now = Date.now();
    const surplus = groupedBy(rows, ({ goal_type, exercise_id }) =>
      goal_type === '1rm' ? `1rm|${String(exercise_id)}` : 'consistency'
    ).flatMap((group) => [...group].sort(newestBy('created_at')).slice(1));
    await end(
      'exercise_goals',
      surplus.map((row) => ({ row, at: now }))
    );
  }
}
