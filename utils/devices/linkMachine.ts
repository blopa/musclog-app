import type {
  WitMotionAdapterState,
  WitMotionLinkEnd,
  WitMotionLinkPhase,
} from '@/modules/witmotion-ble/src/types';

import {
  DEVICE_ERROR_CATEGORY,
  type DeviceErrorCode,
  ERRORS_NATIVE_DOES_NOT_REARM,
} from './deviceErrors';

export type LinkStatePhase =
  'idle' | 'connecting' | 'preparing' | 'ready' | 'reconnecting' | 'failed' | 'blocked' | 'stopped';

export type LinkBlocker = 'poweredOff' | 'access' | 'unsupported';

export type LinkTimerName = 'connect' | 'data' | 'overdue' | 'receiving';

type LinkBase = {
  deviceId: string | null;
  lastError: DeviceErrorCode | null;
};

type WaitingState = LinkBase & {
  phase: 'connecting' | 'reconnecting';
  attemptId: string;
  isOverdue: boolean;
};

type LinkedState = LinkBase & {
  phase: 'preparing' | 'ready';
  attemptId: string;
  receiving: boolean;
  batteryPercent: number | null;
};

type BlockedState = LinkBase & {
  phase: 'blocked';
  blockedBy: LinkBlocker;
  attemptId: string | null;
};

type FailedState = LinkBase & { phase: 'failed'; failure: DeviceErrorCode };

type RestingState = LinkBase & { phase: 'idle' | 'stopped' };

export type LinkState = RestingState | WaitingState | LinkedState | FailedState | BlockedState;

export type LinkMachineEvent =
  | { type: 'attempt'; deviceId: string; attemptId: string; recovering: boolean }
  | { type: 'phase'; attemptId: string; phase: WitMotionLinkPhase }
  | { type: 'end'; attemptId: string; end: WitMotionLinkEnd; persistent: boolean }
  | { type: 'giveUp'; code: DeviceErrorCode }
  | { type: 'overdue' }
  | { type: 'blocked'; blockedBy: LinkBlocker }
  | { type: 'adapter'; state: WitMotionAdapterState; wanted: boolean }
  | { type: 'receiving'; receiving: boolean }
  | { type: 'battery'; percent: number }
  | { type: 'stop' }
  | { type: 'release' };

export const INITIAL_LINK_STATE: LinkState = { phase: 'idle', deviceId: null, lastError: null };

export function isLinked(state: LinkState): state is LinkedState {
  return state.phase === 'preparing' || state.phase === 'ready';
}

function isWaiting(state: LinkState): state is WaitingState {
  return state.phase === 'connecting' || state.phase === 'reconnecting';
}

export function isLinkInProgress(state: LinkState): boolean {
  return isLinked(state) || isWaiting(state);
}

export function attemptIdOf(state: LinkState): string | null {
  return 'attemptId' in state ? state.attemptId : null;
}

export function isReceiving(state: LinkState): boolean {
  return isLinked(state) && state.receiving;
}

export function batteryPercentOf(state: LinkState): number | null {
  return isLinked(state) ? state.batteryPercent : null;
}

export function failureOf(state: LinkState): DeviceErrorCode | null {
  return state.phase === 'failed' ? state.failure : null;
}

export function fixableBlockerOf(state: LinkState): 'poweredOff' | 'access' | null {
  return state.phase === 'blocked' && state.blockedBy !== 'unsupported' ? state.blockedBy : null;
}

export type LinkForDevice = {
  status: DeviceStatus;
  isConnectedOrTrying: boolean;
  blockedBy: 'poweredOff' | 'access' | null;
  batteryPercent: number | null;
  receiving: boolean;
  lastError: DeviceErrorCode | null;
};

export function linkForDevice(state: LinkState, deviceId: string): LinkForDevice {
  const status = deviceStatus(state, deviceId);
  if (state.deviceId !== deviceId) {
    return {
      status,
      isConnectedOrTrying: false,
      blockedBy: null,
      batteryPercent: null,
      receiving: false,
      lastError: null,
    };
  }

  return {
    status,
    isConnectedOrTrying: isLinkInProgress(state),
    blockedBy: fixableBlockerOf(state),
    batteryPercent: batteryPercentOf(state),
    receiving: isReceiving(state),
    lastError: state.lastError,
  };
}

const NO_TIMERS: ReadonlySet<LinkTimerName> = new Set();

export function wantedTimers(state: LinkState): ReadonlySet<LinkTimerName> {
  switch (state.phase) {
    case 'connecting':
    case 'reconnecting':
      return new Set(state.isOverdue ? ['connect'] : ['connect', 'overdue']);
    case 'preparing':
      return new Set(['data', 'receiving']);
    case 'ready':
      return new Set(['receiving']);
    case 'idle':
    case 'stopped':
    case 'failed':
    case 'blocked':
      return NO_TIMERS;
  }
}

const baseOf = ({ deviceId, lastError }: LinkState): LinkBase => ({ deviceId, lastError });

function blocked(state: LinkState, blockedBy: LinkBlocker): LinkState {
  if (state.phase === 'blocked' && state.blockedBy === blockedBy) {
    return state;
  }

  return {
    ...baseOf(state),
    phase: 'blocked',
    blockedBy,
    attemptId: blockedBy === 'poweredOff' ? attemptIdOf(state) : null,
  };
}

function failed(state: LinkState, code: DeviceErrorCode): LinkState {
  return { ...baseOf(state), phase: 'failed', failure: code, lastError: code };
}

function reconnecting(
  state: LinkState,
  attemptId: string,
  isOverdue: boolean,
  lastError: DeviceErrorCode | null = state.lastError
): LinkState {
  return { ...baseOf(state), lastError, phase: 'reconnecting', attemptId, isOverdue };
}

function reducePhase(state: LinkState, attemptId: string, phase: WitMotionLinkPhase): LinkState {
  if (phase === 'connecting') {
    return isWaiting(state) ? state : reconnecting(state, attemptId, false);
  }

  const next = phase === 'streaming' ? 'ready' : 'preparing';
  if (state.phase === next || state.phase === 'ready') {
    return state;
  }

  return {
    ...baseOf(state),
    lastError: next === 'ready' ? null : state.lastError,
    phase: next,
    attemptId,
    receiving: isLinked(state) ? state.receiving : false,
    batteryPercent: isLinked(state) ? state.batteryPercent : null,
  };
}

function reduceEnd(
  state: LinkState,
  attemptId: string,
  end: WitMotionLinkEnd,
  persistent: boolean
): LinkState {
  if (end.reason === 'requested') {
    return state;
  }

  if (end.reason === 'bluetoothOff') {
    return blocked(state, 'poweredOff');
  }

  if (end.code === 'accessDenied') {
    return blocked(state, 'access');
  }

  if (end.code === 'unsupported') {
    return blocked(state, 'unsupported');
  }

  if (!persistent || ERRORS_NATIVE_DOES_NOT_REARM.has(end.code)) {
    return failed(state, end.code);
  }

  return reconnecting(
    state,
    attemptId,
    state.phase === 'reconnecting' && state.isOverdue,
    end.code
  );
}

function reduceAdapter(
  state: LinkState,
  adapter: WitMotionAdapterState,
  wanted: boolean
): LinkState {
  const isResting = state.phase === 'idle' || state.phase === 'stopped';
  if (adapter === 'poweredOff' || adapter === 'resetting') {
    return isResting ? state : blocked(state, 'poweredOff');
  }

  if (adapter === 'unauthorized') {
    return isResting ? state : blocked(state, 'access');
  }

  if (adapter !== 'poweredOn' || state.phase !== 'blocked' || state.blockedBy !== 'poweredOff') {
    return state;
  }

  return wanted && state.attemptId
    ? reconnecting(state, state.attemptId, false)
    : { ...baseOf(state), phase: 'idle' };
}

export function linkReducer(state: LinkState, event: LinkMachineEvent): LinkState {
  switch (event.type) {
    case 'attempt': {
      const sameDevice = state.deviceId === event.deviceId;
      const base: LinkBase = {
        deviceId: event.deviceId,
        lastError: sameDevice ? state.lastError : null,
      };
      if (!event.recovering) {
        return { ...base, phase: 'connecting', attemptId: event.attemptId, isOverdue: false };
      }

      return {
        ...base,
        phase: 'reconnecting',
        attemptId: event.attemptId,
        isOverdue: sameDevice && isWaiting(state) && state.isOverdue,
      };
    }

    case 'phase':
      return event.attemptId === attemptIdOf(state)
        ? reducePhase(state, event.attemptId, event.phase)
        : state;

    case 'end':
      return event.attemptId === attemptIdOf(state)
        ? reduceEnd(state, event.attemptId, event.end, event.persistent)
        : state;

    case 'giveUp':
      return isLinkInProgress(state) ? failed(state, event.code) : state;

    case 'overdue':
      return isWaiting(state) && !state.isOverdue ? { ...state, isOverdue: true } : state;

    case 'blocked':
      return blocked(state, event.blockedBy);

    case 'adapter':
      return reduceAdapter(state, event.state, event.wanted);

    case 'receiving':
      return isLinked(state) && state.receiving !== event.receiving
        ? { ...state, receiving: event.receiving }
        : state;

    case 'battery':
      return isLinked(state) && state.batteryPercent !== event.percent
        ? { ...state, batteryPercent: event.percent }
        : state;

    case 'stop':
      return { ...baseOf(state), phase: 'stopped' };

    case 'release':
      return { ...baseOf(state), phase: 'idle' };
  }
}

export type DeviceStatus =
  | 'notConnected'
  | 'connecting'
  | 'preparing'
  | 'ready'
  | 'reconnecting'
  | 'notFound'
  | 'couldNotConnect'
  | 'unsupported'
  | 'off'
  | 'bluetoothOff'
  | 'needsAccess';

export function deviceStatus(state: LinkState, deviceId: string | null): DeviceStatus {
  if (!deviceId || state.deviceId !== deviceId) {
    return 'notConnected';
  }

  switch (state.phase) {
    case 'idle':
      return 'notConnected';
    case 'connecting':
      return state.isOverdue ? 'notFound' : 'connecting';
    case 'preparing':
      return 'preparing';
    case 'ready':
      return 'ready';
    case 'reconnecting':
      return state.isOverdue ? 'notFound' : 'reconnecting';
    case 'failed':
      if (state.failure === 'deviceNotFound') {
        return 'notFound';
      }

      return DEVICE_ERROR_CATEGORY[state.failure] === 'notSupported'
        ? 'unsupported'
        : 'couldNotConnect';
    case 'blocked':
      if (state.blockedBy === 'access') {
        return 'needsAccess';
      }

      return state.blockedBy === 'unsupported' ? 'unsupported' : 'bluetoothOff';
    case 'stopped':
      return 'off';
  }
}
