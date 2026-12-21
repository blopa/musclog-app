import { type TrackingFocus, tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { commitmentTracks, stateForSeason } from '@/utils/freshStart/state';
import type {
  FreshStartHabits,
  FreshStartState,
  FreshStartTrack,
  FreshStartView,
  FreshStartWindow,
} from '@/utils/freshStart/types';

export type FreshStartViewInput = {
  window: FreshStartWindow | null;
  state: FreshStartState;
  trackingFocus: TrackingFocus;
  intuitiveEating: boolean;
  locks: { workout: boolean; nutrition: boolean };
  lockPending: boolean;
  habits: FreshStartHabits | null;
  comeback: { active: boolean; stalled: boolean };
};

const HIDDEN: FreshStartView = { kind: 'hidden', tracks: [], suppressComeback: false };

function unlocked(track: FreshStartTrack, locks: FreshStartViewInput['locks']): boolean {
  return track === 'training' ? !locks.workout : !locks.nutrition;
}

function offeredTracks(input: FreshStartViewInput, habits: FreshStartHabits): FreshStartTrack[] {
  const wanted: FreshStartTrack[] = [
    ...(tracksWorkouts(input.trackingFocus) ? (['training'] as const) : []),
    ...(tracksNutrition(input.trackingFocus) && !input.intuitiveEating ? (['food'] as const) : []),
  ];

  return wanted.filter((track) => !habits[track].established && unlocked(track, input.locks));
}

export function freshStartView(input: FreshStartViewInput): FreshStartView {
  const { window } = input;
  if (!window || input.lockPending || (input.comeback.active && !input.comeback.stalled)) {
    return HIDDEN;
  }

  const state = stateForSeason(input.state, window.seasonYear);
  if (state.status === 'dismissed') {
    return HIDDEN;
  }

  if (state.status === 'joined') {
    const tracks = commitmentTracks(state).filter((track) => unlocked(track, input.locks));

    return tracks.length > 0 ? { kind: 'joined', tracks, suppressComeback: true } : HIDDEN;
  }

  if (window.phase === 'joinedOnly' || !input.habits) {
    return HIDDEN;
  }

  const tracks = offeredTracks(input, input.habits);

  return tracks.length > 0 ? { kind: 'offer', tracks, suppressComeback: true } : HIDDEN;
}
