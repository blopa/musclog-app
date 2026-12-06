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
  | 'idle'
  | 'connecting'
  | 'preparing'
  | 'ready'
  | 'reconnecting'
  | 'failed'
  | 'blocked'
  | 'stopped';

export type LinkBlocker = 'poweredOff' | 'access' | 'unsupported';

export type LinkState = {
  phase: LinkStatePhase;
  deviceId: string | null;
  attemptId: string | null;
  isOverdue: boolean;
  failure: DeviceErrorCode | null;
  blockedBy: LinkBlocker | null;
  lastError: DeviceErrorCode | null;
  receiving: boolean;
  batteryPercent: number | null;
};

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

export const INITIAL_LINK_STATE: LinkState = {
  phase: 'idle',
  deviceId: null,
  attemptId: null,
  isOverdue: false,
  failure: null,
  blockedBy: null,
  lastError: null,
  receiving: false,
  batteryPercent: null,
};

const NO_DATA = { receiving: false, batteryPercent: null } as const;

const WAITING_PHASES: ReadonlySet<LinkStatePhase> = new Set(['connecting', 'reconnecting']);

export function isLinked(state: LinkState): boolean {
  return state.phase === 'preparing' || state.phase === 'ready';
}

export function isLinkInProgress(state: LinkState): boolean {
  return isLinked(state) || WAITING_PHASES.has(state.phase);
}

function blocked(state: LinkState, blockedBy: LinkBlocker): LinkState {
  if (state.phase === 'blocked' && state.blockedBy === blockedBy) {
    return state;
  }

  return {
    ...state,
    ...NO_DATA,
    phase: 'blocked',
    blockedBy,
    attemptId: blockedBy === 'poweredOff' ? state.attemptId : null,
    isOverdue: false,
    failure: null,
  };
}

function failed(state: LinkState, code: DeviceErrorCode): LinkState {
  return {
    ...state,
    ...NO_DATA,
    phase: 'failed',
    failure: code,
    lastError: code,
    attemptId: null,
    blockedBy: null,
    isOverdue: false,
  };
}

function reducePhase(state: LinkState, phase: WitMotionLinkPhase): LinkState {
  if (phase === 'connecting') {
    if (WAITING_PHASES.has(state.phase)) {
      return state;
    }

    return { ...state, ...NO_DATA, phase: 'reconnecting', blockedBy: null, isOverdue: false };
  }

  const next = phase === 'streaming' ? 'ready' : 'preparing';
  if (state.phase === next || state.phase === 'ready') {
    return state;
  }

  return {
    ...state,
    phase: next,
    blockedBy: null,
    failure: null,
    isOverdue: false,
    lastError: next === 'ready' ? null : state.lastError,
  };
}

function reduceEnd(state: LinkState, end: WitMotionLinkEnd, persistent: boolean): LinkState {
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

  return {
    ...state,
    ...NO_DATA,
    phase: 'reconnecting',
    blockedBy: null,
    failure: null,
    lastError: end.code,
    isOverdue: state.phase === 'reconnecting' && state.isOverdue,
  };
}

export function linkReducer(state: LinkState, event: LinkMachineEvent): LinkState {
  switch (event.type) {
    case 'attempt': {
      const sameDevice = state.deviceId === event.deviceId;
      return {
        ...state,
        ...NO_DATA,
        phase: event.recovering ? 'reconnecting' : 'connecting',
        deviceId: event.deviceId,
        attemptId: event.attemptId,
        blockedBy: null,
        failure: null,
        isOverdue: event.recovering && sameDevice && state.isOverdue,
        lastError: sameDevice ? state.lastError : null,
      };
    }

    case 'phase':
      return event.attemptId === state.attemptId ? reducePhase(state, event.phase) : state;

    case 'end':
      return event.attemptId === state.attemptId
        ? reduceEnd(state, event.end, event.persistent)
        : state;

    case 'giveUp':
      return isLinkInProgress(state) ? failed(state, event.code) : state;

    case 'overdue':
      return WAITING_PHASES.has(state.phase) && !state.isOverdue
        ? { ...state, isOverdue: true }
        : state;

    case 'blocked':
      return blocked(state, event.blockedBy);

    case 'adapter': {
      if (event.state === 'poweredOff' || event.state === 'resetting') {
        return state.phase === 'idle' || state.phase === 'stopped'
          ? state
          : blocked(state, 'poweredOff');
      }

      if (event.state === 'unauthorized') {
        return state.phase === 'idle' || state.phase === 'stopped'
          ? state
          : blocked(state, 'access');
      }

      if (event.state !== 'poweredOn' || state.blockedBy !== 'poweredOff') {
        return state;
      }

      return event.wanted
        ? { ...state, phase: 'reconnecting', blockedBy: null, isOverdue: false }
        : { ...state, phase: 'idle', blockedBy: null, attemptId: null };
    }

    case 'receiving':
      if (state.receiving === event.receiving || (event.receiving && !isLinked(state))) {
        return state;
      }

      return { ...state, receiving: event.receiving };

    case 'battery':
      return isLinked(state) && state.batteryPercent !== event.percent
        ? { ...state, batteryPercent: event.percent }
        : state;

    case 'stop':
      return {
        ...state,
        ...NO_DATA,
        phase: 'stopped',
        attemptId: null,
        blockedBy: null,
        failure: null,
        isOverdue: false,
      };

    case 'release':
      return { ...INITIAL_LINK_STATE, deviceId: state.deviceId, lastError: state.lastError };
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

      return state.failure && DEVICE_ERROR_CATEGORY[state.failure] === 'notSupported'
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
