import { AppState, Platform } from 'react-native';

import { BleDeviceService } from '@/database/services/BleDeviceService';
import type {
  WitMotionAdapterState,
  WitMotionDataBatch,
  WitMotionLink,
  WitMotionLinkEnd,
} from '@/modules/witmotion-ble/src/types';
import { createListeners } from '@/utils/createListeners';
import type { DeviceErrorCode } from '@/utils/devices/deviceErrors';
import {
  attemptIdOf,
  INITIAL_LINK_STATE,
  isLinked,
  isLinkInProgress,
  type LinkMachineEvent,
  linkReducer,
  type LinkState,
  type LinkTimerName,
  wantedTimers,
} from '@/utils/devices/linkMachine';
import { handleError } from '@/utils/handleError';
import { reportMessage } from '@/utils/sentry';

import { getSensorTransport } from './transport';
import type { SensorTransport } from './types';

export type LinkOwner = 'workout' | 'detail' | 'setup';

export type LinkEndedReason = 'lost' | 'bluetoothOff' | 'requested';

export const SETUP_CONNECT_TIMEOUT_MS = 15_000;
export const DATA_TIMEOUT_MS = 10_000;
export const NOT_FOUND_AFTER_MS = 30_000;
export const RECEIVING_IDLE_MS = 2_000;

type Timer = ReturnType<typeof setTimeout> | null;

export type BatchListener = (batch: WitMotionDataBatch, linkKey: string | null) => void;

class SensorLink {
  private state: LinkState = INITIAL_LINK_STATE;
  private owners = new Map<LinkOwner, string>();
  private changes = createListeners();
  private batchListeners = new Set<BatchListener>();
  private endedListeners = new Set<(linkKey: string, reason: LinkEndedReason) => void>();
  private transport: SensorTransport | null = null;
  private unsubscribers: (() => void)[] = [];
  private timers: Record<LinkTimerName, Timer> = {
    connect: null,
    data: null,
    overdue: null,
    receiving: null,
  };
  private adapter: WitMotionAdapterState = 'unknown';
  private attemptCounter = 0;
  private linkCounter = 0;
  private linkKey: string | null = null;
  private rearmedAttemptId: string | null = null;

  getSnapshot = (): LinkState => this.state;

  subscribe = (listener: () => void): (() => void) => this.changes.subscribe(listener);

  onBatch = (listener: BatchListener): (() => void) => {
    this.batchListeners.add(listener);
    return () => {
      this.batchListeners.delete(listener);
    };
  };

  onLinkEnded = (listener: (linkKey: string, reason: LinkEndedReason) => void): (() => void) => {
    this.endedListeners.add(listener);
    return () => {
      this.endedListeners.delete(listener);
    };
  };

  currentLinkKey = (): string | null => (this.state.phase === 'ready' ? this.linkKey : null);

  /** A screen starts wanting the link. Calling it again with the same device changes nothing. */
  acquire = (owner: LinkOwner, deviceId: string): void => {
    if (this.owners.get(owner) === deviceId) {
      return;
    }

    this.setOwner(owner, deviceId);
    if (this.state.deviceId !== deviceId || !isLinkInProgress(this.state)) {
      this.open(deviceId, false);
    }
  };

  /** The person asked to connect: also leaves "turned off by me" and retries a waiting attempt. */
  connect = (owner: LinkOwner, deviceId: string): void => {
    this.setOwner(owner, deviceId);
    if (this.state.deviceId === deviceId && isLinked(this.state)) {
      return;
    }

    this.open(deviceId, false);
  };

  release = (owner: LinkOwner): void => {
    if (!this.owners.has(owner)) {
      return;
    }

    if (owner === 'workout' && this.state.phase === 'reconnecting') {
      this.report('device-reconnect-gave-up', this.state.lastError);
    }

    this.owners.delete(owner);
    const deviceId = this.wantedDeviceId();
    if (deviceId) {
      if (deviceId !== this.state.deviceId) {
        this.open(deviceId, false);
      }

      return;
    }

    this.linkKey = null;
    this.transport?.disconnect();
    this.dispatch({ type: 'release' });
    this.detach();
  };

  /** The person turned the sensor off: nothing reconnects until they ask or a new workout starts. */
  disconnect = (): void => {
    this.endCurrentLink('requested');
    this.transport?.disconnect();
    this.dispatch({ type: 'stop' });
  };

  reset = (): void => {
    this.owners.clear();
    this.detach();
    this.linkKey = null;
    this.rearmedAttemptId = null;
    this.adapter = 'unknown';
    this.state = INITIAL_LINK_STATE;
    this.syncTimers();
    this.changes.notify();
  };

  private dispatch(event: LinkMachineEvent) {
    const next = linkReducer(this.state, event);
    if (next !== this.state) {
      this.state = next;
      this.syncTimers();
      this.changes.notify();
    }
  }

  private setOwner(owner: LinkOwner, deviceId: string) {
    this.owners.delete(owner);
    this.owners.set(owner, deviceId);
    this.attach();
  }

  private wantedDeviceId(): string | null {
    return [...this.owners.values()].at(-1) ?? null;
  }

  private isPersistent(deviceId: string | null): boolean {
    return deviceId !== null && this.owners.get('workout') === deviceId;
  }

  private attach() {
    if (this.unsubscribers.length > 0) {
      return;
    }

    const transport = getSensorTransport();
    this.transport = transport;
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        this.reconcile().catch((error) =>
          handleError(error, 'devices.reconcile', { showSnackbar: false })
        );
      }
    });
    this.unsubscribers = [
      transport.subscribeLink(this.handleLink),
      transport.subscribeData(this.handleData),
      transport.subscribeAdapter(this.handleAdapter),
      () => appState.remove(),
    ];
  }

  private detach() {
    const unsubscribers = this.unsubscribers;
    this.unsubscribers = [];
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  }

  private startTimer(name: LinkTimerName, ms: number, run: () => void) {
    if (!wantedTimers(this.state).has(name)) {
      return;
    }

    this.clearTimer(name);
    this.timers[name] = setTimeout(() => {
      this.timers[name] = null;
      run();
    }, ms);
  }

  private clearTimer(name: LinkTimerName) {
    const timer = this.timers[name];
    if (timer) {
      clearTimeout(timer);
      this.timers[name] = null;
    }
  }

  private syncTimers() {
    const wanted = wantedTimers(this.state);
    for (const name of Object.keys(this.timers) as LinkTimerName[]) {
      if (!wanted.has(name)) {
        this.clearTimer(name);
      }
    }

    if (wanted.has('overdue') && this.timers.overdue === null) {
      this.startTimer('overdue', NOT_FOUND_AFTER_MS, () => this.dispatch({ type: 'overdue' }));
    }
  }

  private open(deviceId: string, recovering: boolean) {
    const transport = this.transport;
    if (!transport) {
      return;
    }

    this.endCurrentLink('requested');
    this.clearTimer('connect');
    if (!recovering) {
      this.clearTimer('overdue');
    }

    this.attemptCounter += 1;
    const attemptId = `${Date.now().toString(36)}-${this.attemptCounter}`;
    this.dispatch({ type: 'attempt', deviceId, attemptId, recovering });

    transport
      .readAccess()
      .then((access) => {
        if (attemptIdOf(this.state) !== attemptId) {
          return;
        }

        if (access !== 'granted') {
          this.dispatch({
            type: 'blocked',
            blockedBy: access === 'unsupported' ? 'unsupported' : 'access',
          });
          return;
        }

        const rearm = this.isPersistent(deviceId);
        this.rearmedAttemptId = rearm ? attemptId : null;
        if (!rearm) {
          this.startTimer('connect', SETUP_CONNECT_TIMEOUT_MS, () =>
            this.giveUp(attemptId, 'connectTimeout')
          );
        }

        transport.connect(deviceId, { attemptId, rearm });
      })
      .catch((error) => {
        void handleError(error, 'devices.connect', { showSnackbar: false });
        this.giveUp(attemptId, 'connectFailed');
      });
  }

  private giveUp(attemptId: string, code: DeviceErrorCode) {
    if (attemptIdOf(this.state) !== attemptId) {
      return;
    }

    this.endCurrentLink('lost');
    this.transport?.disconnect();
    this.dispatch({ type: 'giveUp', code });
    this.report('device-connect-failed', code);
  }

  private endCurrentLink(reason: LinkEndedReason) {
    const linkKey = this.linkKey;
    if (!linkKey) {
      return;
    }

    this.linkKey = null;
    for (const listener of this.endedListeners) {
      listener(linkKey, reason);
    }
  }

  private startLink(attemptId: string) {
    if (this.linkKey) {
      return;
    }

    this.linkCounter += 1;
    this.linkKey = `${attemptId}:${this.linkCounter}`;
    this.startTimer('data', DATA_TIMEOUT_MS, () => this.onNoData(attemptId));
  }

  private onNoData(attemptId: string) {
    const { deviceId } = this.state;
    if (attemptIdOf(this.state) !== attemptId || !deviceId) {
      return;
    }

    if (!this.isPersistent(deviceId)) {
      this.giveUp(attemptId, 'connectTimeout');
      return;
    }

    this.endCurrentLink('lost');
    this.transport?.disconnect();
    this.open(deviceId, true);
  }

  private handleLink = (link: WitMotionLink) => {
    const attemptId = attemptIdOf(this.state);
    if (!attemptId || link.attemptId !== attemptId) {
      return;
    }

    if (link.end) {
      this.handleEnd(attemptId, link.end);
      return;
    }

    if (!link.phase) {
      return;
    }

    if (link.phase === 'connecting') {
      this.endCurrentLink('lost');
    }

    this.dispatch({ type: 'phase', attemptId, phase: link.phase });

    if (link.phase === 'linkUp' || link.phase === 'notifying') {
      this.startLink(attemptId);
    } else if (link.phase === 'streaming') {
      this.startLink(attemptId);
      this.markUsed();
    }
  };

  private handleEnd(attemptId: string, end: WitMotionLinkEnd) {
    if (end.reason === 'requested') {
      return;
    }

    const { deviceId } = this.state;
    this.endCurrentLink(end.reason === 'bluetoothOff' ? 'bluetoothOff' : 'lost');
    this.dispatch({ type: 'end', attemptId, end, persistent: this.isPersistent(deviceId) });

    if (this.state.phase === 'reconnecting') {
      if (deviceId && this.rearmedAttemptId !== attemptId) {
        this.open(deviceId, true);
      }

      return;
    }

    if (this.state.phase === 'failed') {
      this.transport?.disconnect();
      this.report('device-connect-failed', end.code);
    }
  }

  private handleData = (batch: WitMotionDataBatch) => {
    if (batch.attemptId !== attemptIdOf(this.state) || !isLinked(this.state)) {
      return;
    }

    this.dispatch({ type: 'receiving', receiving: true });
    const battery = batch.liveData.batteryPercent;
    if (battery !== null) {
      this.dispatch({ type: 'battery', percent: Math.round(battery) });
    }

    this.startTimer('receiving', RECEIVING_IDLE_MS, () =>
      this.dispatch({ type: 'receiving', receiving: false })
    );

    for (const listener of this.batchListeners) {
      listener(batch, this.linkKey);
    }
  };

  private handleAdapter = (adapter: WitMotionAdapterState) => {
    const previous = this.adapter;
    this.adapter = adapter;

    if (adapter === 'poweredOff' || adapter === 'resetting' || adapter === 'unauthorized') {
      this.endCurrentLink('bluetoothOff');
      this.dispatch({ type: 'adapter', state: adapter, wanted: this.owners.size > 0 });
      return;
    }

    if (adapter !== 'poweredOn' || previous === 'poweredOn') {
      return;
    }

    const deviceId = this.wantedDeviceId();
    if (this.state.phase !== 'blocked' || this.state.blockedBy !== 'poweredOff') {
      return;
    }

    this.dispatch({ type: 'adapter', state: adapter, wanted: deviceId !== null });
    if (!deviceId) {
      return;
    }

    const attemptId = attemptIdOf(this.state);
    if (!attemptId || this.rearmedAttemptId !== attemptId) {
      this.open(deviceId, true);
    }
  };

  private async reconcile() {
    const transport = this.transport;
    const deviceId = this.wantedDeviceId();
    if (!transport || !deviceId) {
      return;
    }

    const attemptId = attemptIdOf(this.state);
    if (this.state.phase === 'blocked') {
      const { blockedBy } = this.state;
      const mayRetry =
        blockedBy === 'access'
          ? (await transport.readAccess()) === 'granted'
          : blockedBy === 'poweredOff' && transport.readAdapter() === 'poweredOn';
      if (mayRetry && this.state.phase === 'blocked') {
        this.open(deviceId, false);
      }

      return;
    }

    if (!isLinkInProgress(this.state)) {
      return;
    }

    const snapshot = await transport.snapshot();
    if (attemptIdOf(this.state) !== attemptId || !isLinkInProgress(this.state)) {
      return;
    }

    if (snapshot.attemptId !== attemptId || (isLinked(this.state) && snapshot.phase === null)) {
      this.endCurrentLink('lost');
      this.open(deviceId, true);
    }
  }

  private markUsed() {
    const { deviceId } = this.state;
    if (deviceId) {
      BleDeviceService.markUsed(deviceId).catch((error) =>
        handleError(error, 'devices.markUsed', { showSnackbar: false })
      );
    }
  }

  private report(message: string, code: DeviceErrorCode | null) {
    reportMessage(message, {
      level: 'info',
      tags: { code: code ?? 'unknown', phase: this.state.phase, platform: Platform.OS },
    });
  }
}

export const sensorLink = new SensorLink();
