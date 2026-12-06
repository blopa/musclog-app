export const TILT_THRESHOLD_DEGREES = 20;
export const TILT_DOT_LIMIT_DEGREES = 45;

type Axis = { start: number; last: number; current: number; min: number; max: number };

export type TiltState = { x: Axis; y: Axis } | null;

const startAxis = (angle: number): Axis => ({
  start: angle,
  last: angle,
  current: angle,
  min: angle,
  max: angle,
});

function moveAxis(axis: Axis, angle: number): Axis {
  const delta = ((((angle - axis.last + 180) % 360) + 360) % 360) - 180;
  const current = axis.current + delta;
  return {
    start: axis.start,
    last: angle,
    current,
    min: Math.min(axis.min, current),
    max: Math.max(axis.max, current),
  };
}

export function addTiltSample(state: TiltState, angle: { x: number; y: number }): TiltState {
  if (!state) {
    return { x: startAxis(angle.x), y: startAxis(angle.y) };
  }

  return { x: moveAxis(state.x, angle.x), y: moveAxis(state.y, angle.y) };
}

export function hasTilted(state: TiltState): boolean {
  return (
    state !== null &&
    (state.x.max - state.x.min >= TILT_THRESHOLD_DEGREES ||
      state.y.max - state.y.min >= TILT_THRESHOLD_DEGREES)
  );
}

function dotOffset(axis: Axis): number {
  const offset = (axis.current - axis.start) / TILT_DOT_LIMIT_DEGREES;
  return Math.max(-1, Math.min(1, offset));
}

export function tiltDot(state: TiltState): { x: number; y: number } {
  return state ? { x: dotOffset(state.x), y: dotOffset(state.y) } : { x: 0, y: 0 };
}
