import type { NavCenterAction } from '@/constants/settings';

export const CENTER_HOLD_MS = 300;

export const CENTER_MOVE_SLOP = 16;

export const CENTER_RECORD_DISTANCE = 56;

export const CENTER_SWITCH_DISTANCE = 72;

export const VOICE_LOCK_DISTANCE = 80;

export const VOICE_CANCEL_DISTANCE = 36;

export type CenterDrag = {
  up: number;
  down: number;
  /** Negative to the left, positive to the right. */
  side: number;
  action: 'up' | 'down' | 'side' | null;
};

export const NO_CENTER_DRAG: CenterDrag = { up: 0, down: 0, side: 0, action: null };

const dragProgress = (distance: number, full: number) =>
  Math.floor(Math.min(Math.max(distance / full, 0), 1) * 10) / 10;

export function centerDrag(
  { dx, dy }: { dx: number; dy: number },
  { upDistance, canSwitch }: { upDistance: number; canSwitch: boolean }
): CenterDrag {
  if (canSwitch && Math.abs(dx) > Math.abs(dy)) {
    const side = dragProgress(Math.abs(dx), CENTER_SWITCH_DISTANCE);

    return { up: 0, down: 0, side: Math.sign(dx) * side, action: side === 1 ? 'side' : null };
  }

  const up = dragProgress(-dy, upDistance);
  const down = dragProgress(dy, VOICE_CANCEL_DISTANCE);
  let action: CenterDrag['action'] = null;

  if (up === 1) {
    action = 'up';
  } else if (down === 1) {
    action = 'down';
  }

  return { up, down, side: 0, action };
}

export type CenterPoint = { x: number; y: number };

export type CenterGesture =
  | { stage: 'idle' }
  /** Camera button down, not yet held long enough to show the menu. */
  | { stage: 'armed'; origin: CenterPoint }
  | { stage: 'menu'; origin: CenterPoint; drag: CenterDrag }
  /** The menu's finger lifted; only a following `press` makes it a release, not a cancel. */
  | { stage: 'released' }
  /** A finger is down on a microphone recording it can still steer. */
  | { stage: 'talking'; origin: CenterPoint; drag: CenterDrag; held: boolean }
  /** A short voice press released before the hold threshold, waiting for a confirming `press`. */
  | { stage: 'shortVoice' }
  /** This touch has done its thing; whatever else it reports is ignored. */
  | { stage: 'spent' };

export const IDLE_CENTER_GESTURE: CenterGesture = { stage: 'idle' };

export type CenterRecording = 'none' | 'busy' | 'locked';

export type CenterContext = {
  mode: NavCenterAction;
  canRecord: boolean;
  canSwitch: boolean;
  recording: CenterRecording;
};

export type CenterEvent =
  | { type: 'pressIn'; point: CenterPoint }
  | { type: 'holdElapsed' }
  | { type: 'move'; point: CenterPoint }
  | { type: 'press' }
  | { type: 'pressOut'; webRelease: boolean };

export type CenterEffect =
  | 'openCamera'
  | 'openMenu'
  | 'cancelMenu'
  | 'selectionHaptic'
  /** Starts a recording, or sends a locked one. */
  | 'pressRecorder'
  | 'releaseRecorder'
  | 'lockRecorder'
  | 'cancelRecorder'
  | 'switchMode';

export type CenterStep = { gesture: CenterGesture; effects: readonly CenterEffect[] };

const step = (gesture: CenterGesture, ...effects: CenterEffect[]): CenterStep => ({
  gesture,
  effects,
});

const SPENT: CenterGesture = { stage: 'spent' };

const sameDrag = (a: CenterDrag, b: CenterDrag) =>
  a.up === b.up && a.down === b.down && a.side === b.side;

const offset = (origin: CenterPoint, point: CenterPoint) => ({
  dx: point.x - origin.x,
  dy: point.y - origin.y,
});

function onPressIn(point: CenterPoint, { mode, canRecord, recording }: CenterContext): CenterStep {
  if (recording === 'locked') {
    return step(SPENT, 'pressRecorder');
  }

  if (recording === 'busy') {
    return step(SPENT);
  }

  if (mode === 'voice') {
    return step(
      { stage: 'talking', origin: point, drag: NO_CENTER_DRAG, held: false },
      'pressRecorder'
    );
  }

  return step(canRecord ? { stage: 'armed', origin: point } : IDLE_CENTER_GESTURE);
}

function onMenuMove(
  gesture: Extract<CenterGesture, { stage: 'menu' }>,
  point: CenterPoint,
  { canSwitch }: CenterContext
): CenterStep {
  const drag = centerDrag(offset(gesture.origin, point), {
    upDistance: CENTER_RECORD_DISTANCE,
    canSwitch,
  });

  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (drag.action) {
    case 'up':
      return step(SPENT, 'pressRecorder', 'lockRecorder');
    case 'down':
      return step(SPENT, 'cancelMenu');
    case 'side':
      return step(SPENT, 'switchMode');
    default:
      return step(sameDrag(gesture.drag, drag) ? gesture : { ...gesture, drag });
  }
}

function onTalkingMove(
  gesture: Extract<CenterGesture, { stage: 'talking' }>,
  point: CenterPoint,
  { canSwitch }: CenterContext
): CenterStep {
  const drag = centerDrag(offset(gesture.origin, point), {
    upDistance: VOICE_LOCK_DISTANCE,
    canSwitch,
  });

  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (drag.action) {
    case 'up':
      return step(SPENT, 'lockRecorder');
    case 'down':
      return step(SPENT, 'cancelRecorder');
    case 'side':
      return step(SPENT, 'cancelRecorder', 'switchMode');
    default:
      return step(sameDrag(gesture.drag, drag) ? gesture : { ...gesture, drag });
  }
}

function onMove(gesture: CenterGesture, point: CenterPoint, context: CenterContext): CenterStep {
  if (gesture.stage === 'menu') {
    return onMenuMove(gesture, point, context);
  }

  if (gesture.stage === 'talking') {
    return onTalkingMove(gesture, point, context);
  }

  if (gesture.stage === 'armed') {
    const { dx, dy } = offset(gesture.origin, point);
    if (Math.hypot(dx, dy) < CENTER_MOVE_SLOP) {
      return step(gesture);
    }

    const menu = onMenuMove(
      { stage: 'menu', origin: gesture.origin, drag: NO_CENTER_DRAG },
      point,
      context
    );

    return step(menu.gesture, 'openMenu', ...menu.effects);
  }

  return step(gesture);
}

/**
 * `press` is a real release (never a cancel) but a browser reports none after a long touch, so on
 * the web the held menu's release is read from `pressOut` instead.
 */
function onPress(gesture: CenterGesture, { mode, recording }: CenterContext): CenterStep {
  if (gesture.stage === 'talking') {
    return gesture.held ? step(gesture) : step({ ...gesture, held: true }, 'selectionHaptic');
  }

  if (gesture.stage === 'shortVoice') {
    return step(IDLE_CENTER_GESTURE, 'selectionHaptic');
  }

  if (gesture.stage === 'spent') {
    return step(IDLE_CENTER_GESTURE);
  }

  if (recording === 'locked') {
    return step(IDLE_CENTER_GESTURE, 'pressRecorder');
  }

  if (mode === 'camera' && recording === 'none') {
    return gesture.stage === 'released'
      ? step(IDLE_CENTER_GESTURE, 'openCamera')
      : step(IDLE_CENTER_GESTURE, 'selectionHaptic', 'openCamera');
  }

  return step(IDLE_CENTER_GESTURE);
}

function onPressOut(gesture: CenterGesture, webRelease: boolean): CenterStep {
  if (gesture.stage === 'armed') {
    return step(IDLE_CENTER_GESTURE);
  }

  if (gesture.stage === 'menu') {
    return webRelease ? step(SPENT, 'openCamera') : step({ stage: 'released' });
  }

  if (gesture.stage === 'talking') {
    return gesture.held
      ? step(SPENT, 'releaseRecorder')
      : step({ stage: 'shortVoice' }, 'releaseRecorder');
  }

  return step(gesture);
}

export function stepCenterGesture(
  gesture: CenterGesture,
  event: CenterEvent,
  context: CenterContext
): CenterStep {
  switch (event.type) {
    case 'pressIn':
      return onPressIn(event.point, context);
    case 'holdElapsed':
      if (gesture.stage === 'armed') {
        return step({ stage: 'menu', origin: gesture.origin, drag: NO_CENTER_DRAG }, 'openMenu');
      }

      if (gesture.stage === 'talking' && !gesture.held) {
        return step({ ...gesture, held: true });
      }

      return step(gesture);
    case 'move':
      return onMove(gesture, event.point, context);
    case 'press':
      return onPress(gesture, context);
    case 'pressOut':
      return onPressOut(gesture, event.webRelease);
  }
}
