import type { WitMotionLinkEnd } from '@/modules/witmotion-ble/src/types';
import type { LinkState, LinkStatePhase } from '@/utils/devices/linkMachine';
import {
  attemptIdOf,
  batteryPercentOf,
  deviceStatus,
  failureOf,
  fixableBlockerOf,
  INITIAL_LINK_STATE,
  isLinkInProgress,
  isLinked,
  isReceiving,
  linkForDevice,
  linkReducer,
  wantedTimers,
} from '@/utils/devices/linkMachine';

const DEVICE = 'device-a';
const ATTEMPT = 'attempt-1';

const withState = (overrides: Partial<LinkState>): LinkState => ({
  ...INITIAL_LINK_STATE,
  ...overrides,
});

const endOf = (
  reason: WitMotionLinkEnd['reason'],
  code: WitMotionLinkEnd['code']
): WitMotionLinkEnd => ({
  reason,
  code,
});

const attempt = (state: LinkState, recovering = false, deviceId = DEVICE): LinkState =>
  linkReducer(state, { type: 'attempt', deviceId, attemptId: ATTEMPT, recovering });

describe('linkReducer attempt', () => {
  it('starts a fresh attempt in connecting', () => {
    const next = attempt(INITIAL_LINK_STATE);
    expect(next.phase).toBe('connecting');
    expect(next.deviceId).toBe(DEVICE);
    expect(next.attemptId).toBe(ATTEMPT);
  });

  it('starts a recovering attempt in reconnecting', () => {
    expect(attempt(INITIAL_LINK_STATE, true).phase).toBe('reconnecting');
  });

  it('keeps isOverdue for a recovering attempt on the same device', () => {
    const overdue = withState({ phase: 'reconnecting', deviceId: DEVICE, isOverdue: true });
    expect(attempt(overdue, true).isOverdue).toBe(true);
  });

  it('clears isOverdue for a non-recovering attempt', () => {
    const overdue = withState({ phase: 'connecting', deviceId: DEVICE, isOverdue: true });
    expect(attempt(overdue, false).isOverdue).toBe(false);
  });

  it('clears isOverdue when the attempt is for another device', () => {
    const overdue = withState({ phase: 'reconnecting', deviceId: 'other', isOverdue: true });
    expect(attempt(overdue, true).isOverdue).toBe(false);
  });

  it('keeps lastError for the same device and drops it for another', () => {
    const failed = withState({ phase: 'failed', deviceId: DEVICE, lastError: 'linkLost' });
    expect(attempt(failed).lastError).toBe('linkLost');
    expect(attempt(withState({ ...failed, deviceId: 'other' })).lastError).toBeNull();
  });
});

describe('linkReducer phase', () => {
  it('ignores a phase for a different attempt', () => {
    const connecting = attempt(INITIAL_LINK_STATE);
    expect(linkReducer(connecting, { type: 'phase', attemptId: 'old', phase: 'streaming' })).toBe(
      connecting
    );
  });

  it('moves linkUp and notifying to preparing', () => {
    const connecting = attempt(INITIAL_LINK_STATE);
    expect(
      linkReducer(connecting, { type: 'phase', attemptId: ATTEMPT, phase: 'linkUp' }).phase
    ).toBe('preparing');
    expect(
      linkReducer(connecting, { type: 'phase', attemptId: ATTEMPT, phase: 'notifying' }).phase
    ).toBe('preparing');
  });

  it('moves streaming to ready and clears lastError', () => {
    const preparing = withState({
      phase: 'preparing',
      deviceId: DEVICE,
      attemptId: ATTEMPT,
      lastError: 'linkLost',
    });
    const next = linkReducer(preparing, { type: 'phase', attemptId: ATTEMPT, phase: 'streaming' });
    expect(next.phase).toBe('ready');
    expect(next.lastError).toBeNull();
  });

  it('turns a connecting phase while ready into reconnecting', () => {
    const ready = withState({ phase: 'ready', deviceId: DEVICE, attemptId: ATTEMPT });
    expect(
      linkReducer(ready, { type: 'phase', attemptId: ATTEMPT, phase: 'connecting' }).phase
    ).toBe('reconnecting');
  });

  it('keeps a waiting state unchanged on a connecting phase', () => {
    const connecting = attempt(INITIAL_LINK_STATE);
    expect(
      linkReducer(connecting, { type: 'phase', attemptId: ATTEMPT, phase: 'connecting' })
    ).toBe(connecting);
  });
});

describe('linkReducer end', () => {
  const connected = withState({ phase: 'preparing', deviceId: DEVICE, attemptId: ATTEMPT });

  it('ignores an end for a different attempt', () => {
    expect(
      linkReducer(connected, {
        type: 'end',
        attemptId: 'old',
        end: endOf('lost', 'linkLost'),
        persistent: true,
      })
    ).toBe(connected);
  });

  it('ignores a requested end', () => {
    expect(
      linkReducer(connected, {
        type: 'end',
        attemptId: ATTEMPT,
        end: endOf('requested', 'linkLost'),
        persistent: true,
      })
    ).toBe(connected);
  });

  it('blocks with poweredOff and keeps the attemptId on bluetoothOff', () => {
    const next = linkReducer(connected, {
      type: 'end',
      attemptId: ATTEMPT,
      end: endOf('bluetoothOff', 'bluetoothOff'),
      persistent: true,
    });
    expect(next.phase).toBe('blocked');
    expect(next.blockedBy).toBe('poweredOff');
    expect(next.attemptId).toBe(ATTEMPT);
  });

  it('blocks with access on accessDenied', () => {
    const next = linkReducer(connected, {
      type: 'end',
      attemptId: ATTEMPT,
      end: endOf('failed', 'accessDenied'),
      persistent: false,
    });
    expect(next.phase).toBe('blocked');
    expect(next.blockedBy).toBe('access');
  });

  it('reconnects on a persistent lost link and keeps the attemptId', () => {
    const next = linkReducer(connected, {
      type: 'end',
      attemptId: ATTEMPT,
      end: endOf('lost', 'linkLost'),
      persistent: true,
    });
    expect(next.phase).toBe('reconnecting');
    expect(next.attemptId).toBe(ATTEMPT);
    expect(next.lastError).toBe('linkLost');
  });

  it('fails a non-persistent lost link with its code', () => {
    const next = linkReducer(connected, {
      type: 'end',
      attemptId: ATTEMPT,
      end: endOf('lost', 'linkLost'),
      persistent: false,
    });
    expect(next.phase).toBe('failed');
    expect(next.failure).toBe('linkLost');
  });

  it.each(['deviceNotFound', 'serviceNotFound'] as const)(
    'fails a persistent end with %s because native does not rearm it',
    (code) => {
      const next = linkReducer(connected, {
        type: 'end',
        attemptId: ATTEMPT,
        end: endOf('failed', code),
        persistent: true,
      });
      expect(next.phase).toBe('failed');
      expect(next.failure).toBe(code);
    }
  );
});

describe('linkReducer giveUp and overdue', () => {
  it('fails a link that is in progress', () => {
    const connecting = attempt(INITIAL_LINK_STATE);
    const next = linkReducer(connecting, { type: 'giveUp', code: 'scanFailed' });
    expect(next.phase).toBe('failed');
    expect(next.failure).toBe('scanFailed');
  });

  it('ignores giveUp when nothing is in progress', () => {
    const idle = INITIAL_LINK_STATE;
    expect(linkReducer(idle, { type: 'giveUp', code: 'scanFailed' })).toBe(idle);
  });

  it('marks a waiting attempt overdue', () => {
    const connecting = attempt(INITIAL_LINK_STATE);
    expect(linkReducer(connecting, { type: 'overdue' }).isOverdue).toBe(true);
  });

  it('ignores overdue outside connecting and reconnecting', () => {
    const preparing = withState({ phase: 'preparing', deviceId: DEVICE });
    expect(linkReducer(preparing, { type: 'overdue' })).toBe(preparing);
    expect(linkReducer(INITIAL_LINK_STATE, { type: 'overdue' })).toBe(INITIAL_LINK_STATE);
  });
});

describe('linkReducer adapter', () => {
  it('leaves idle and stopped alone when powered off', () => {
    expect(
      linkReducer(INITIAL_LINK_STATE, { type: 'adapter', state: 'poweredOff', wanted: true })
    ).toBe(INITIAL_LINK_STATE);
    const stopped = withState({ phase: 'stopped' });
    expect(linkReducer(stopped, { type: 'adapter', state: 'poweredOff', wanted: true })).toBe(
      stopped
    );
  });

  it('blocks an active link with poweredOff', () => {
    const connecting = attempt(INITIAL_LINK_STATE);
    const next = linkReducer(connecting, { type: 'adapter', state: 'poweredOff', wanted: true });
    expect(next.phase).toBe('blocked');
    expect(next.blockedBy).toBe('poweredOff');
  });

  it('reconnects when powered on after poweredOff and wanted', () => {
    const blocked = linkReducer(attempt(INITIAL_LINK_STATE), {
      type: 'adapter',
      state: 'poweredOff',
      wanted: true,
    });
    const next = linkReducer(blocked, { type: 'adapter', state: 'poweredOn', wanted: true });
    expect(next).toEqual({
      phase: 'reconnecting',
      deviceId: DEVICE,
      lastError: null,
      attemptId: ATTEMPT,
      isOverdue: false,
    });
  });

  it('goes idle when powered on after a failure that left no attempt to resume', () => {
    const failed = withState({ phase: 'failed', deviceId: DEVICE, failure: 'scanFailed' });
    const off = linkReducer(failed, { type: 'adapter', state: 'poweredOff', wanted: true });
    expect(off).toMatchObject({ phase: 'blocked', blockedBy: 'poweredOff', attemptId: null });
    const on = linkReducer(off, { type: 'adapter', state: 'poweredOn', wanted: true });
    expect(on).toEqual({ phase: 'idle', deviceId: DEVICE, lastError: null });
  });

  it('goes idle when powered on after poweredOff and not wanted', () => {
    const blocked = linkReducer(attempt(INITIAL_LINK_STATE), {
      type: 'adapter',
      state: 'poweredOff',
      wanted: true,
    });
    const next = linkReducer(blocked, { type: 'adapter', state: 'poweredOn', wanted: false });
    expect(next).toEqual({ phase: 'idle', deviceId: DEVICE, lastError: null });
  });

  it('stays stopped through powered off and back on', () => {
    const stopped = linkReducer(attempt(INITIAL_LINK_STATE), { type: 'stop' });
    const off = linkReducer(stopped, { type: 'adapter', state: 'poweredOff', wanted: true });
    const on = linkReducer(off, { type: 'adapter', state: 'poweredOn', wanted: true });
    expect(off.phase).toBe('stopped');
    expect(on.phase).toBe('stopped');
  });

  it('blocks an active link with access when unauthorized', () => {
    const connecting = attempt(INITIAL_LINK_STATE);
    const next = linkReducer(connecting, { type: 'adapter', state: 'unauthorized', wanted: true });
    expect(next.phase).toBe('blocked');
    expect(next.blockedBy).toBe('access');
  });
});

describe('linkReducer receiving and battery', () => {
  it('turns receiving on only while linked', () => {
    const ready = withState({ phase: 'ready', deviceId: DEVICE });
    expect(linkReducer(ready, { type: 'receiving', receiving: true }).receiving).toBe(true);
    const connecting = attempt(INITIAL_LINK_STATE);
    expect(linkReducer(connecting, { type: 'receiving', receiving: true })).toBe(connecting);
  });

  it('returns the same object when receiving does not change', () => {
    expect(linkReducer(INITIAL_LINK_STATE, { type: 'receiving', receiving: false })).toBe(
      INITIAL_LINK_STATE
    );
  });

  it('records battery only while linked and returns the same object otherwise', () => {
    const ready = withState({ phase: 'ready', deviceId: DEVICE });
    expect(linkReducer(ready, { type: 'battery', percent: 80 }).batteryPercent).toBe(80);
    expect(linkReducer(ready, { type: 'battery', percent: 80 })).not.toBe(ready);
    const same = linkReducer(ready, { type: 'battery', percent: 80 });
    expect(linkReducer(same, { type: 'battery', percent: 80 })).toBe(same);
    expect(linkReducer(INITIAL_LINK_STATE, { type: 'battery', percent: 50 })).toBe(
      INITIAL_LINK_STATE
    );
  });
});

describe('linkReducer stop and release', () => {
  it('stops from any state', () => {
    const ready = withState({
      phase: 'ready',
      deviceId: DEVICE,
      attemptId: ATTEMPT,
      receiving: true,
    });
    expect(linkReducer(ready, { type: 'stop' })).toEqual({
      phase: 'stopped',
      deviceId: DEVICE,
      lastError: null,
    });
  });

  const phases: LinkStatePhase[] = [
    'idle',
    'connecting',
    'preparing',
    'ready',
    'reconnecting',
    'failed',
    'blocked',
    'stopped',
  ];

  it.each(phases)('releases from %s to idle keeping deviceId and lastError', (phase) => {
    const state = withState({
      phase,
      deviceId: DEVICE,
      attemptId: ATTEMPT,
      lastError: 'linkLost',
      batteryPercent: 70,
      receiving: true,
    });
    expect(linkReducer(state, { type: 'release' })).toEqual({
      phase: 'idle',
      deviceId: DEVICE,
      lastError: 'linkLost',
    });
  });
});

describe('wantedTimers', () => {
  it.each([
    ['idle', []],
    ['stopped', []],
    ['failed', []],
    ['blocked', []],
    ['connecting', ['connect', 'overdue']],
    ['reconnecting', ['connect', 'overdue']],
    ['preparing', ['data', 'receiving']],
    ['ready', ['receiving']],
  ] as const)('wants %s to run %j', (phase, timers) => {
    expect([...wantedTimers(withState({ phase, isOverdue: false })).values()].sort()).toEqual(
      [...timers].sort()
    );
  });

  it('stops the overdue clock once a waiting state is overdue', () => {
    const overdue = withState({ phase: 'reconnecting', isOverdue: true });
    expect([...wantedTimers(overdue)]).toEqual(['connect']);
  });
});

describe('selectors', () => {
  const ready = withState({
    phase: 'ready',
    deviceId: DEVICE,
    attemptId: ATTEMPT,
    receiving: true,
    batteryPercent: 64,
  });

  it('reads attempt, receiving and battery only from states that carry them', () => {
    expect(attemptIdOf(ready)).toBe(ATTEMPT);
    expect(isReceiving(ready)).toBe(true);
    expect(batteryPercentOf(ready)).toBe(64);
    expect(attemptIdOf(INITIAL_LINK_STATE)).toBeNull();
    expect(isReceiving(INITIAL_LINK_STATE)).toBe(false);
    expect(batteryPercentOf(INITIAL_LINK_STATE)).toBeNull();
  });

  it('reports a failure only while failed', () => {
    expect(failureOf(withState({ phase: 'failed', failure: 'scanFailed' }))).toBe('scanFailed');
    expect(failureOf(ready)).toBeNull();
  });

  it('offers only a blocker the person can fix', () => {
    expect(fixableBlockerOf(withState({ phase: 'blocked', blockedBy: 'access' }))).toBe('access');
    expect(fixableBlockerOf(withState({ phase: 'blocked', blockedBy: 'unsupported' }))).toBeNull();
    expect(fixableBlockerOf(ready)).toBeNull();
  });
});

describe('isLinked and isLinkInProgress', () => {
  it('counts preparing and ready as linked', () => {
    expect(isLinked(withState({ phase: 'preparing' }))).toBe(true);
    expect(isLinked(withState({ phase: 'ready' }))).toBe(true);
    expect(isLinked(withState({ phase: 'connecting' }))).toBe(false);
  });

  it('counts connecting, reconnecting and linked as in progress', () => {
    expect(isLinkInProgress(withState({ phase: 'connecting' }))).toBe(true);
    expect(isLinkInProgress(withState({ phase: 'reconnecting' }))).toBe(true);
    expect(isLinkInProgress(withState({ phase: 'ready' }))).toBe(true);
    expect(isLinkInProgress(withState({ phase: 'failed' }))).toBe(false);
    expect(isLinkInProgress(withState({ phase: 'idle' }))).toBe(false);
  });
});

describe('deviceStatus', () => {
  it('reports another device as not connected', () => {
    const ready = withState({ phase: 'ready', deviceId: 'other' });
    expect(deviceStatus(ready, DEVICE)).toBe('notConnected');
    expect(deviceStatus(ready, null)).toBe('notConnected');
  });

  it('reports an overdue connecting or reconnecting link as not found', () => {
    expect(
      deviceStatus(withState({ phase: 'connecting', deviceId: DEVICE, isOverdue: true }), DEVICE)
    ).toBe('notFound');
    expect(
      deviceStatus(withState({ phase: 'reconnecting', deviceId: DEVICE, isOverdue: true }), DEVICE)
    ).toBe('notFound');
  });

  it('reports a failed deviceNotFound as not found', () => {
    expect(
      deviceStatus(
        withState({ phase: 'failed', deviceId: DEVICE, failure: 'deviceNotFound' }),
        DEVICE
      )
    ).toBe('notFound');
  });

  it('reports a failed serviceNotFound as unsupported', () => {
    expect(
      deviceStatus(
        withState({ phase: 'failed', deviceId: DEVICE, failure: 'serviceNotFound' }),
        DEVICE
      )
    ).toBe('unsupported');
  });

  it('reports a failed connectTimeout as could not connect', () => {
    expect(
      deviceStatus(
        withState({ phase: 'failed', deviceId: DEVICE, failure: 'connectTimeout' }),
        DEVICE
      )
    ).toBe('couldNotConnect');
  });

  it('maps blocked states to access, unsupported or bluetooth off', () => {
    expect(
      deviceStatus(withState({ phase: 'blocked', deviceId: DEVICE, blockedBy: 'access' }), DEVICE)
    ).toBe('needsAccess');
    expect(
      deviceStatus(
        withState({ phase: 'blocked', deviceId: DEVICE, blockedBy: 'unsupported' }),
        DEVICE
      )
    ).toBe('unsupported');
    expect(
      deviceStatus(
        withState({ phase: 'blocked', deviceId: DEVICE, blockedBy: 'poweredOff' }),
        DEVICE
      )
    ).toBe('bluetoothOff');
  });

  it('reports a stopped link as off', () => {
    expect(deviceStatus(withState({ phase: 'stopped', deviceId: DEVICE }), DEVICE)).toBe('off');
  });

  it('reports the live phases directly', () => {
    expect(deviceStatus(withState({ phase: 'connecting', deviceId: DEVICE }), DEVICE)).toBe(
      'connecting'
    );
    expect(deviceStatus(withState({ phase: 'preparing', deviceId: DEVICE }), DEVICE)).toBe(
      'preparing'
    );
    expect(deviceStatus(withState({ phase: 'ready', deviceId: DEVICE }), DEVICE)).toBe('ready');
    expect(deviceStatus(withState({ phase: 'reconnecting', deviceId: DEVICE }), DEVICE)).toBe(
      'reconnecting'
    );
    expect(deviceStatus(withState({ phase: 'idle', deviceId: DEVICE }), DEVICE)).toBe(
      'notConnected'
    );
  });
});

describe('linkForDevice', () => {
  const ready = withState({
    phase: 'ready',
    deviceId: DEVICE,
    attemptId: ATTEMPT,
    receiving: true,
    batteryPercent: 64,
    lastError: 'linkLost',
  });

  it('reports this device from the link', () => {
    expect(linkForDevice(ready, DEVICE)).toEqual({
      status: 'ready',
      isConnectedOrTrying: true,
      blockedBy: null,
      batteryPercent: 64,
      receiving: true,
      lastError: 'linkLost',
    });
  });

  it('reports a fixable blocker for this device', () => {
    const blocked = withState({ phase: 'blocked', deviceId: DEVICE, blockedBy: 'access' });
    expect(linkForDevice(blocked, DEVICE)).toEqual({
      status: 'needsAccess',
      isConnectedOrTrying: false,
      blockedBy: 'access',
      batteryPercent: null,
      receiving: false,
      lastError: null,
    });
  });

  it('reports nothing about another device', () => {
    expect(linkForDevice(ready, 'device-b')).toEqual({
      status: 'notConnected',
      isConnectedOrTrying: false,
      blockedBy: null,
      batteryPercent: null,
      receiving: false,
      lastError: null,
    });
  });
});
