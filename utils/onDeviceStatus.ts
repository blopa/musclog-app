import type { AppleAvailability } from '@/modules/on-device-ai';

import {
  downloadFraction,
  isTransferState,
  type LocalModelInstallState,
} from './localModels/install';
import {
  type OnDeviceCapabilities,
  onDeviceCapabilities,
  type OnDeviceEngine,
} from './onDeviceEngine';

export type OnDeviceStatusState =
  | 'ready'
  | 'needsDownload'
  | 'downloading'
  | 'downloadFailed'
  | 'appleNotEligible'
  | 'appleOff'
  | 'appleNotReady'
  | 'unsupported';

export type OnDeviceModelReading = {
  supported: boolean;
  state: LocalModelInstallState;
  projectorInstalled: boolean;
  updateAvailable: boolean;
};

export type OnDeviceOptions = {
  apple: boolean;
  model: boolean;
};

export type OnDeviceStatus = {
  initialized: boolean;
  engine: OnDeviceEngine;
  state: OnDeviceStatusState;
  appleState: OnDeviceStatusState;
  progress: number | null;
  capabilities: OnDeviceCapabilities;
  updateAvailable: boolean;
  options: OnDeviceOptions;
};

export type OnDeviceStatusInput = {
  initialized?: boolean;
  engine: OnDeviceEngine;
  appleAvailability: AppleAvailability;
  model: OnDeviceModelReading;
  deviceOk: boolean;
  textModelReady?: boolean;
  voiceRouterReady?: boolean;
};

function appleState(availability: AppleAvailability): OnDeviceStatusState {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (availability) {
    case 'available':
      return 'ready';
    case 'deviceNotEligible':
      return 'appleNotEligible';
    case 'appleIntelligenceNotEnabled':
      return 'appleOff';
    case 'modelNotReady':
      return 'appleNotReady';
    default:
      return 'unsupported';
  }
}

function modelState(model: OnDeviceModelReading, deviceOk: boolean): OnDeviceStatusState {
  if (!model.supported || !deviceOk) {
    return 'unsupported';
  }

  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (model.state.kind) {
    case 'ready':
      return 'ready';
    case 'downloading':
    case 'paused':
    case 'importing':
    case 'verifying':
    case 'installing':
      return 'downloading';
    case 'failed':
      return 'downloadFailed';
    default:
      return 'needsDownload';
  }
}

function modelProgress(state: LocalModelInstallState): number | null {
  if (isTransferState(state)) {
    return downloadFraction(state.receivedBytes, state.totalBytes);
  }

  return state.kind === 'verifying' || state.kind === 'installing' ? 1 : null;
}

export function deriveOnDeviceStatus(input: OnDeviceStatusInput): OnDeviceStatus {
  const isApple = input.engine === 'apple';
  const resolvedAppleState = appleState(input.appleAvailability);

  return {
    initialized: input.initialized ?? false,
    engine: input.engine,
    state: isApple ? resolvedAppleState : modelState(input.model, input.deviceOk),
    appleState: resolvedAppleState,
    progress: isApple ? null : modelProgress(input.model.state),
    capabilities: onDeviceCapabilities(
      input.engine,
      input.model.projectorInstalled,
      input.textModelReady ?? false,
      input.voiceRouterReady ?? false
    ),
    updateAvailable: !isApple && input.model.updateAvailable,
    options: {
      apple:
        input.appleAvailability === 'available' ||
        input.appleAvailability === 'appleIntelligenceNotEnabled' ||
        input.appleAvailability === 'modelNotReady',
      model: input.model.supported && input.deviceOk,
    },
  };
}

export function hasLocalAiOption(status: Pick<OnDeviceStatus, 'options'>): boolean {
  return status.options.apple || status.options.model;
}

export function isOnDeviceReady(status: Pick<OnDeviceStatus, 'state'>): boolean {
  return status.state === 'ready';
}
