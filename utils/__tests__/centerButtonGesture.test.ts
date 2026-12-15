import {
  CENTER_MOVE_SLOP,
  CENTER_RECORD_DISTANCE,
  CENTER_SWITCH_DISTANCE,
  centerDrag,
  type CenterContext,
  type CenterEffect,
  type CenterEvent,
  type CenterGesture,
  IDLE_CENTER_GESTURE,
  stepCenterGesture,
  VOICE_CANCEL_DISTANCE,
  VOICE_LOCK_DISTANCE,
} from '@/utils/centerButtonGesture';

const ORIGIN = { x: 200, y: 700 };

const CAMERA: CenterContext = {
  mode: 'camera',
  canRecord: true,
  canSwitch: true,
  recording: 'none',
};
const MIC: CenterContext = { ...CAMERA, mode: 'voice' };

const down: CenterEvent = { type: 'pressIn', point: ORIGIN };
const hold: CenterEvent = { type: 'holdElapsed' };
const move = (dx: number, dy: number): CenterEvent => ({
  type: 'move',
  point: { x: ORIGIN.x + dx, y: ORIGIN.y + dy },
});
const press: CenterEvent = { type: 'press' };
const up: CenterEvent = { type: 'pressOut', webRelease: false };
const webUp: CenterEvent = { type: 'pressOut', webRelease: true };

function run(context: CenterContext, ...events: CenterEvent[]) {
  let gesture: CenterGesture = IDLE_CENTER_GESTURE;
  const effects: CenterEffect[] = [];

  for (const event of events) {
    const next = stepCenterGesture(gesture, event, context);
    gesture = next.gesture;
    effects.push(...next.effects);
  }

  return { gesture, effects };
}

describe('centerDrag', () => {
  const both = { upDistance: 80, canSwitch: true };

  it('measures how far up and down the finger is', () => {
    expect(centerDrag({ dx: 0, dy: -40 }, both)).toEqual({
      up: 0.5,
      down: 0,
      side: 0,
      action: null,
    });
    expect(centerDrag({ dx: 0, dy: -80 }, both).action).toBe('up');
    expect(centerDrag({ dx: 0, dy: VOICE_CANCEL_DISTANCE }, both).action).toBe('down');
  });

  it('signs a sideways drag by its direction', () => {
    expect(centerDrag({ dx: -CENTER_SWITCH_DISTANCE / 2, dy: 0 }, both).side).toBe(-0.5);
    expect(centerDrag({ dx: -CENTER_SWITCH_DISTANCE, dy: 10 }, both)).toMatchObject({
      side: -1,
      action: 'side',
    });
    expect(centerDrag({ dx: CENTER_SWITCH_DISTANCE, dy: -10 }, both)).toMatchObject({
      side: 1,
      action: 'side',
    });
  });

  it('follows whichever axis the finger moved further along', () => {
    expect(centerDrag({ dx: 90, dy: -100 }, both)).toMatchObject({ side: 0, action: 'up' });
    expect(centerDrag({ dx: 100, dy: -90 }, both)).toMatchObject({ up: 0, action: 'side' });
  });

  it('ignores sideways movement when there is nothing to switch to', () => {
    expect(centerDrag({ dx: 300, dy: -80 }, { upDistance: 80, canSwitch: false })).toMatchObject({
      side: 0,
      action: 'up',
    });
  });
});

describe('camera button', () => {
  it('opens the camera on a tap', () => {
    expect(run(CAMERA, down, press, up).effects).toEqual(['selectionHaptic', 'openCamera']);
    expect(run(CAMERA, down, up, press).effects).toEqual(['selectionHaptic', 'openCamera']);
  });

  it('opens the camera once when a held menu is let go on a phone', () => {
    expect(run(CAMERA, down, hold, up, press).effects).toEqual(['openMenu', 'openCamera']);
  });

  it('opens the camera once when a held menu is let go in a browser', () => {
    expect(run(CAMERA, down, hold, webUp).effects).toEqual(['openMenu', 'openCamera']);
    expect(run(CAMERA, down, hold, webUp, press).effects).toEqual(['openMenu', 'openCamera']);
  });

  it('does nothing when the touch is taken away from a held menu', () => {
    const cancelled = run(CAMERA, down, hold, up);

    expect(cancelled.effects).toEqual(['openMenu']);
    expect(cancelled.gesture.stage).not.toBe('menu');
  });

  it('cancels on a swipe down, and the release after it opens nothing', () => {
    expect(run(CAMERA, down, hold, move(0, VOICE_CANCEL_DISTANCE), up, press).effects).toEqual([
      'openMenu',
      'cancelMenu',
    ]);
  });

  it.each([-CENTER_SWITCH_DISTANCE, CENTER_SWITCH_DISTANCE])(
    'switches the button on a swipe of %i sideways',
    (dx) => {
      expect(run(CAMERA, down, hold, move(dx, 0), up, press).effects).toEqual([
        'openMenu',
        'switchMode',
      ]);
    }
  );

  it('starts a hands-free recording on a swipe up, which letting go leaves on', () => {
    expect(run(CAMERA, down, hold, move(0, -CENTER_RECORD_DISTANCE), up, press).effects).toEqual([
      'openMenu',
      'pressRecorder',
      'lockRecorder',
    ]);
  });

  it('does the same for a swipe up quick enough that the press is reported first', () => {
    expect(run(CAMERA, down, move(0, -CENTER_RECORD_DISTANCE), press, up).effects).toEqual([
      'openMenu',
      'pressRecorder',
      'lockRecorder',
    ]);
  });

  it('ignores where the finger goes after the swipe up', () => {
    expect(
      run(
        CAMERA,
        down,
        hold,
        move(0, -CENTER_RECORD_DISTANCE),
        move(0, -CENTER_RECORD_DISTANCE - VOICE_LOCK_DISTANCE),
        move(0, VOICE_CANCEL_DISTANCE),
        move(CENTER_SWITCH_DISTANCE * 2, 0),
        up
      ).effects
    ).toEqual(['openMenu', 'pressRecorder', 'lockRecorder']);
  });

  it('shows the menu as soon as the finger clearly moves', () => {
    expect(run(CAMERA, down, move(0, -CENTER_MOVE_SLOP + 1)).gesture.stage).toBe('armed');
    expect(run(CAMERA, down, move(0, -CENTER_MOVE_SLOP)).gesture.stage).toBe('menu');
  });

  it('hands back the same gesture while the drag reads the same', () => {
    const held = run(CAMERA, down, hold, move(0, -14)).gesture;

    expect(stepCenterGesture(held, move(0, -15), CAMERA).gesture).toBe(held);
  });

  it('stays a plain button where nothing can record', () => {
    const plain = { ...CAMERA, canRecord: false, canSwitch: false };

    expect(run(plain, down, hold, move(200, -200), press, up).effects).toEqual([
      'selectionHaptic',
      'openCamera',
    ]);
  });

  it('opens the camera for a click that had no touch, as a screen reader sends', () => {
    expect(run(CAMERA, press).effects).toEqual(['selectionHaptic', 'openCamera']);
  });
});

describe('microphone button', () => {
  it('records from the press and sends on release', () => {
    expect(run(MIC, down, up).effects).toEqual(['pressRecorder', 'releaseRecorder']);
  });

  it('never locks a short hold by itself', () => {
    expect(run(MIC, down, up).effects).toEqual(['pressRecorder', 'releaseRecorder']);
  });

  it('locks upwards and cancels downwards', () => {
    expect(run(MIC, down, move(0, -VOICE_LOCK_DISTANCE), up).effects).toEqual([
      'pressRecorder',
      'lockRecorder',
    ]);
    expect(run(MIC, down, move(0, VOICE_CANCEL_DISTANCE), up).effects).toEqual([
      'pressRecorder',
      'cancelRecorder',
    ]);
  });

  it('throws the words away and switches on a sideways swipe', () => {
    expect(run(MIC, down, move(-CENTER_SWITCH_DISTANCE, 0), up, press).effects).toEqual([
      'pressRecorder',
      'cancelRecorder',
      'switchMode',
    ]);
  });

  it('does not switch where there is no camera to switch to', () => {
    expect(
      run({ ...MIC, canSwitch: false }, down, move(CENTER_SWITCH_DISTANCE, 0)).effects
    ).toEqual(['pressRecorder']);
  });

  it('does not open the camera on a click', () => {
    expect(run(MIC, press).effects).toEqual([]);
  });

  it('gives selection feedback on a short tap, regardless of press/release order', () => {
    expect(run(MIC, down, up, press).effects).toEqual([
      'pressRecorder',
      'releaseRecorder',
      'selectionHaptic',
    ]);
    expect(run(MIC, down, press, up).effects).toEqual([
      'pressRecorder',
      'selectionHaptic',
      'releaseRecorder',
    ]);
  });

  it('does not give selection feedback when a short voice touch is cancelled without press', () => {
    expect(run(MIC, down, up).effects).toEqual(['pressRecorder', 'releaseRecorder']);
  });

  it('does not give selection feedback on a held voice recording', () => {
    expect(run(MIC, down, hold, up, press).effects).toEqual(['pressRecorder', 'releaseRecorder']);
    expect(run(MIC, down, hold, press, up).effects).toEqual(['pressRecorder', 'releaseRecorder']);
  });
});

describe('a recording that is already running', () => {
  it.each([CAMERA, MIC])('is sent by one touch on a locked $mode button', (context) => {
    expect(run({ ...context, recording: 'locked' }, down, up, press).effects).toEqual([
      'pressRecorder',
    ]);
  });

  it('is sent by a screen reader click', () => {
    expect(run({ ...CAMERA, recording: 'locked' }, press).effects).toEqual(['pressRecorder']);
  });

  it('is left alone while it finishes', () => {
    expect(run({ ...CAMERA, recording: 'busy' }, down, hold, up, press).effects).toEqual([]);
  });
});
