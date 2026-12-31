import { COACH_WELCOME_PAYLOAD_JSON } from '@/constants/coachWelcome';
import type { TableRow } from '@/database/portableRows';
import { isSyncedSetting } from '@/utils/cloud/syncedSettings';
import {
  COUNTED_BY_THE_PHONE,
  CYCLE_METRIC_TYPES,
  STEPS_METRIC_TYPE,
  type SyncedTableName,
} from '@/utils/cloud/syncedTables';

import type { Ledger } from './ledger';
import { isUntouchedFoundationFood } from './wireIds';

export type Verdict = 'send' | 'skip' | 'hold';

export interface RuleContext {
  ledger: Ledger;
  currentUserId: string | null;
  settingsInUse: ReadonlySet<string>;
  startOfToday: number;
}

type Rule = (row: TableRow, context: RuleContext, parent: TableRow | undefined) => Verdict;

const sendUnless = (isSkipped: boolean): Verdict => (isSkipped ? 'skip' : 'send');
const staysHere = ({ type, external_id }: TableRow): boolean =>
  CYCLE_METRIC_TYPES.includes(String(type)) ||
  (external_id != null && COUNTED_BY_THE_PHONE.includes(String(type)));
const isKnownFood = (ledger: Ledger, food: TableRow) =>
  !isUntouchedFoundationFood(food) || ledger.get('foods', String(food.id)) !== undefined;

const RULES: Partial<Record<SyncedTableName, Rule>> = {
  users: (row, { currentUserId }) => sendUnless(row.id !== currentUserId),
  settings: (row, { settingsInUse }) =>
    sendUnless(!isSyncedSetting(String(row.type)) || !settingsInUse.has(String(row.id))),
  user_metrics: (row, { startOfToday }) =>
    row.type === STEPS_METRIC_TYPE && Number(row.date) >= startOfToday
      ? 'hold'
      : sendUnless(staysHere(row)),
  user_metrics_notes: (_, __, metric) => sendUnless(metric !== undefined && staysHere(metric)),
  chat_messages: (row) => sendUnless(row.payload_json === COACH_WELCOME_PAYLOAD_JSON),
  exercises: (row) => sendUnless(row.source === 'app'),
  exercise_muscles: (_, __, exercise) => sendUnless(exercise?.source === 'app'),
  foods: (row, { ledger }) => sendUnless(!isKnownFood(ledger, row)),
  food_food_portions: (_, { ledger }, food) =>
    sendUnless(food !== undefined && !isKnownFood(ledger, food)),
  scale_readings: (row) => (row.status === 'pending' ? 'hold' : sendUnless(row.status !== 'saved')),
  workout_logs: (row) => (row.completed_at == null && row.deleted_at == null ? 'hold' : 'send'),
};

export function verdictOn(
  table: SyncedTableName,
  row: TableRow,
  context: RuleContext,
  parent: TableRow | undefined
): Verdict {
  const wasNeverSent = !context.ledger.get(table, String(row.id))?.document;

  if (row.deleted_at != null && wasNeverSent) {
    return 'skip';
  }

  return RULES[table]?.(row, context, parent) ?? 'send';
}

export function newestPerKey(
  rows: readonly TableRow[],
  key: (row: TableRow) => string
): TableRow[] {
  const newest = new Map<string, TableRow>();
  const isLive = (row: TableRow) => row.deleted_at == null;

  for (const row of rows) {
    const current = newest.get(key(row));
    const isBetter =
      !current ||
      (isLive(row) === isLive(current)
        ? Number(row.updated_at) > Number(current.updated_at)
        : isLive(row));

    if (isBetter) {
      newest.set(key(row), row);
    }
  }

  return [...newest.values()];
}
