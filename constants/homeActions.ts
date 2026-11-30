export const HOME_ACTION_KEYS = [
  'start_workout',
  'track_food',
  'scan_barcode',
  'ai_photo',
  'my_meals',
  'add_note',
  'log_cardio',
] as const;

export type HomeActionKey = (typeof HOME_ACTION_KEYS)[number];

export const HOME_ACTIONS_PER_ROW = 2;
export const MAX_HOME_ACTIONS = HOME_ACTIONS_PER_ROW * 2;

export const MIN_HOME_ACTIONS = HOME_ACTIONS_PER_ROW;

export const DEFAULT_HOME_ACTIONS: readonly HomeActionKey[] = ['start_workout', 'track_food'];

function isHomeActionKey(value: unknown): value is HomeActionKey {
  return typeof value === 'string' && (HOME_ACTION_KEYS as readonly string[]).includes(value);
}

export function parseHomeActions(raw: null | string | undefined): HomeActionKey[] {
  if (!raw) {
    return [...DEFAULT_HOME_ACTIONS];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [...DEFAULT_HOME_ACTIONS];
    }

    const uniqueActions = Array.from(new Set(parsed.filter(isHomeActionKey)));

    if (uniqueActions.length < MIN_HOME_ACTIONS) {
      return [...DEFAULT_HOME_ACTIONS];
    }

    return uniqueActions.slice(0, MAX_HOME_ACTIONS);
  } catch {
    return [...DEFAULT_HOME_ACTIONS];
  }
}

export function toggleHomeAction(
  selected: readonly HomeActionKey[],
  key: HomeActionKey
): readonly HomeActionKey[] {
  if (selected.includes(key)) {
    if (selected.length <= MIN_HOME_ACTIONS) {
      return selected;
    }

    return selected.filter((k) => k !== key);
  }

  if (selected.length >= MAX_HOME_ACTIONS) {
    return selected;
  }

  return [...selected, key];
}
