import type { WitMotionConnectionView, WitMotionLinkPhase, WitMotionState } from './types';

const LINKED_PHASES: ReadonlySet<WitMotionLinkPhase> = new Set([
  'linkUp',
  'notifying',
  'streaming',
]);

export function deriveConnectionView(state: WitMotionState): WitMotionConnectionView {
  const { link } = state;
  const phase = link?.phase ?? null;
  const isConnected = phase !== null && LINKED_PHASES.has(phase);
  const failedEnd = link?.end && link.end.reason !== 'requested' ? link.end : null;
  const error =
    state.scanError?.detail ??
    state.scanError?.code ??
    failedEnd?.detail ??
    failedEnd?.code ??
    null;

  let status: WitMotionConnectionView['status'] = 'idle';
  if (phase === 'connecting') {
    status = 'connecting';
  } else if (isConnected) {
    status = 'connected';
  } else if (state.isScanning) {
    status = 'scanning';
  } else if (error) {
    status = 'error';
  }

  const connectedDevice =
    isConnected && link
      ? (state.discoveredDevices.find((device) => device.id === link.deviceId) ?? {
          id: link.deviceId,
          name: link.deviceId,
        })
      : null;

  return { status, isConnected, connectedDevice, error };
}
