import { type HomeActionKey } from '@/constants/homeActions';
import { type HomeHeatmaps, type NavItemKey } from '@/constants/settings';
import { type TrackingFocus } from '@/constants/trackingFocus';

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

function sameActions(a: readonly HomeActionKey[], b: readonly HomeActionKey[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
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
  } = {};

  if (current.navSlot1 === prev.navSlot1 && next.navSlot1 !== prev.navSlot1) {
    patch.navSlot1 = next.navSlot1;
  }

  if (current.navSlot2 === prev.navSlot2 && next.navSlot2 !== prev.navSlot2) {
    patch.navSlot2 = next.navSlot2;
  }

  if (current.navSlot3 === prev.navSlot3 && next.navSlot3 !== prev.navSlot3) {
    patch.navSlot3 = next.navSlot3;
  }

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
