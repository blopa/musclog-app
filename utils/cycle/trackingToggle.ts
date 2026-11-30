export type TrackingToggleAction = 'none' | 'pause' | 'resume' | 'setup';

export function resolveTrackingToggle(input: {
  requested: boolean | undefined;
  isActive: boolean;
  hasPausedCycle: boolean;
}): TrackingToggleAction {
  const { requested, isActive, hasPausedCycle } = input;
  if (requested === undefined || requested === isActive) {
    return 'none';
  }

  if (!requested) {
    return 'pause';
  }

  return hasPausedCycle ? 'resume' : 'setup';
}
