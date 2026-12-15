import { type HomeActionKey } from '@/constants/homeActions';
import { type HomeHeatmaps, type NavItemKey } from '@/constants/settings';
import { TRACKING_FOCUSES, type TrackingFocus } from '@/constants/trackingFocus';

export type TrackingFocusPreset = {
  readonly navSlot1: NavItemKey;
  readonly navSlot2: NavItemKey;
  readonly navSlot3: NavItemKey;
  readonly homeActions: readonly HomeActionKey[];
  readonly homeHeatmaps: HomeHeatmaps;
};

export type TrackingFocusPatch = Partial<TrackingFocusPreset>;

export const FOCUS_PRESETS: Record<TrackingFocus, TrackingFocusPreset> = {
  both: {
    navSlot1: 'workouts',
    navSlot2: 'food',
    navSlot3: 'coach',
    homeActions: ['start_workout', 'track_food'],
    homeHeatmaps: 'none',
  },
  workout: {
    navSlot1: 'workouts',
    navSlot2: 'progress',
    navSlot3: 'coach',
    homeActions: ['start_workout', 'log_cardio'],
    homeHeatmaps: 'workouts',
  },
  nutrition: {
    navSlot1: 'food',
    navSlot2: 'progress',
    navSlot3: 'coach',
    homeActions: ['track_food', 'scan_barcode'],
    homeHeatmaps: 'nutrition',
  },
};

const NAV_SLOT_KEYS = ['navSlot1', 'navSlot2', 'navSlot3'] as const;

type NavSlotKey = (typeof NAV_SLOT_KEYS)[number];

function sameActions(a: readonly HomeActionKey[], b: readonly HomeActionKey[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

export function isUntouchedPresetHomeActions(actions: readonly HomeActionKey[]): boolean {
  return TRACKING_FOCUSES.some((focus) => sameActions(actions, FOCUS_PRESETS[focus].homeActions));
}

function navSlotPatch(
  current: TrackingFocusPreset,
  prev: TrackingFocusPreset,
  next: TrackingFocusPreset
): Partial<Pick<TrackingFocusPreset, NavSlotKey>> {
  const changed = new Set(
    NAV_SLOT_KEYS.filter((key) => current[key] === prev[key] && next[key] !== prev[key])
  );
  const valueAt = (key: NavSlotKey) => (changed.has(key) ? next[key] : current[key]);
  const clashing = () =>
    [...changed].find((key) =>
      NAV_SLOT_KEYS.some((other) => other !== key && valueAt(other) === next[key])
    );

  for (let key = clashing(); key; key = clashing()) {
    changed.delete(key);
  }

  return Object.fromEntries([...changed].map((key) => [key, next[key]]));
}

export function focusSwitchPatch(
  current: TrackingFocusPreset,
  from: TrackingFocus,
  to: TrackingFocus
): TrackingFocusPatch {
  if (from === to) {
    return {};
  }

  const prev = FOCUS_PRESETS[from];
  const next = FOCUS_PRESETS[to];
  const patch: {
    navSlot1?: NavItemKey;
    navSlot2?: NavItemKey;
    navSlot3?: NavItemKey;
    homeActions?: readonly HomeActionKey[];
    homeHeatmaps?: HomeHeatmaps;
  } = navSlotPatch(current, prev, next);

  if (
    sameActions(current.homeActions, prev.homeActions) &&
    !sameActions(next.homeActions, prev.homeActions)
  ) {
    patch.homeActions = next.homeActions;
  }

  if (current.homeHeatmaps === prev.homeHeatmaps && next.homeHeatmaps !== prev.homeHeatmaps) {
    patch.homeHeatmaps = next.homeHeatmaps;
  }

  return patch;
}
