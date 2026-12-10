import * as Device from 'expo-device';
import { AppState, Platform } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import type { AppleAvailability } from '@/modules/on-device-ai';
import { createListeners } from '@/utils/createListeners';
import { handleError } from '@/utils/handleError';
import { evaluateLocalModelDevice } from '@/utils/localModels/deviceGate';
import { type OnDeviceEngineChoice, resolveOnDeviceEngine } from '@/utils/onDeviceEngine';
import { deriveOnDeviceStatus, type OnDeviceStatus } from '@/utils/onDeviceStatus';

import { isDevWebLocalModel } from './devWebBridge';
import { localModelStore, localRouterStore, localTextModelStore } from './modelStore';
import { isLocalModelSimulated } from './webSimulation';

/**
 * Apple's availability is read through an inline require: `utils/onDeviceAi.ios` imports the
 * Apple AI package, which throws where its native module is absent, and this store is reached from
 * `SettingsContext`, so a static import would load it into every screen and test.
 */
function readAppleAvailability(): Promise<AppleAvailability> {
  return (
    require('@/utils/onDeviceAi') as typeof import('@/utils/onDeviceAi')
  ).getAppleAvailability();
}

type Readings = {
  engineChoice: OnDeviceEngineChoice;
  appleAvailability: AppleAvailability;
};

async function readChoice(): Promise<OnDeviceEngineChoice> {
  return SettingsService.get(SETTINGS.onDeviceEngine);
}

type Session = {
  readings: Readings;
  initialized: boolean;
  current: OnDeviceStatus | null;
  running: Promise<OnDeviceStatus> | null;
  trailing: Promise<OnDeviceStatus> | null;
  unsubscribeModel: (() => void) | null;
  unsubscribeTextModel: (() => void) | null;
  unsubscribeRouter: (() => void) | null;
  appStateSubscription: { remove: () => void } | null;
};

function createSession(): Session {
  return {
    readings: { engineChoice: 'auto', appleAvailability: 'unsupportedOs' },
    initialized: false,
    current: null,
    running: null,
    trailing: null,
    unsubscribeModel: null,
    unsubscribeTextModel: null,
    unsubscribeRouter: null,
    appStateSubscription: null,
  };
}

let session = createSession();
const { subscribe, notify, clear: clearListeners } = createListeners();

function deviceOk(): boolean {
  if (isDevWebLocalModel() || isLocalModelSimulated()) {
    return true;
  }

  return evaluateLocalModelDevice({
    platform: Platform.OS,
    totalMemoryBytes: Device.totalMemory,
    cpuArchitectures: Device.supportedCpuArchitectures,
  }).ok;
}

function recompute(target: Session) {
  target.current = deriveOnDeviceStatus({
    initialized: target.initialized,
    engine: resolveOnDeviceEngine(target.readings.engineChoice, Platform.OS),
    appleAvailability: target.readings.appleAvailability,
    model: localModelStore.getSnapshot(),
    textModelReady: localTextModelStore.getSnapshot().state.kind === 'ready',
    voiceRouterReady: localRouterStore.getSnapshot().state.kind === 'ready',
    deviceOk: deviceOk(),
  });
  notify();
}

function wire(target: Session) {
  if (target.unsubscribeModel) {
    return;
  }

  target.unsubscribeModel = localModelStore.subscribe(() => recompute(target));
  target.unsubscribeTextModel = localTextModelStore.subscribe(() => recompute(target));
  target.unsubscribeRouter = localRouterStore.subscribe(() => recompute(target));
  target.appStateSubscription = AppState.addEventListener('change', (next) => {
    if (next === 'active') {
      void refreshOnDeviceStatus();
    }
  });
}

function snapshotOf(target: Session): OnDeviceStatus {
  if (!target.current) {
    recompute(target);
  }

  return target.current as OnDeviceStatus;
}

export function getOnDeviceStatusSnapshot(): OnDeviceStatus {
  return snapshotOf(session);
}

export const subscribeOnDeviceStatus = subscribe;

async function probe(target: Session): Promise<OnDeviceStatus> {
  try {
    const [engineChoice, appleAvailability] = await Promise.all([
      readChoice().catch(() => target.readings.engineChoice),
      readAppleAvailability(),
      localModelStore.refresh(),
      localTextModelStore.refresh(),
      localRouterStore.refresh(),
    ]);
    target.readings = { engineChoice, appleAvailability };
    target.initialized = true;
    recompute(target);
  } catch (error) {
    handleError(error, 'onDeviceStatus.refresh', { showSnackbar: false });
  }

  return snapshotOf(target);
}

function startProbe(target: Session): Promise<OnDeviceStatus> {
  const run = probe(target);
  target.running = run;
  void run.then(() => {
    if (target.running === run && !target.trailing) {
      target.running = null;
    }
  });

  return run;
}

export function refreshOnDeviceStatus(): Promise<OnDeviceStatus> {
  const target = session;
  wire(target);
  if (!target.running) {
    return startProbe(target);
  }

  if (!target.trailing) {
    target.trailing = target.running.then(() => {
      target.trailing = null;

      return startProbe(target);
    });
  }

  return target.trailing;
}

export function resetOnDeviceStatusForTests() {
  session.unsubscribeModel?.();
  session.unsubscribeTextModel?.();
  session.unsubscribeRouter?.();
  session.appStateSubscription?.remove();
  session = createSession();
  clearListeners();
}
