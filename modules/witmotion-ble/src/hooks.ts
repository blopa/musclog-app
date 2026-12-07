import { useMemo, useSyncExternalStore } from 'react';

import { witMotionClient } from './client';
import { deriveConnectionView } from './connectionView';
import type { WitMotionHookResult } from './types';

const subscribeToNothing = () => () => undefined;

export type UseWitMotionOptions = {
  enabled?: boolean;
};

function useWitMotionState({ enabled = true }: UseWitMotionOptions = {}): WitMotionHookResult {
  const state = useSyncExternalStore(
    enabled ? witMotionClient.subscribe : subscribeToNothing,
    witMotionClient.getSnapshot,
    witMotionClient.getSnapshot
  );

  return useMemo(
    () => ({
      ...state,
      ...deriveConnectionView(state),
      requestPermissions: witMotionClient.requestPermissions,
      startScan: witMotionClient.startScan,
      stopScan: witMotionClient.stopScan,
      connect: witMotionClient.connect,
      disconnect: witMotionClient.disconnect,
      reset: witMotionClient.reset,
      setOutputRate: witMotionClient.setOutputRate,
      setBandwidth: witMotionClient.setBandwidth,
      setAngleZero: witMotionClient.setAngleZero,
      startMagCalibration: witMotionClient.startMagCalibration,
      stopMagCalibration: witMotionClient.stopMagCalibration,
      requestMagneticField: witMotionClient.requestMagneticField,
      requestBattery: witMotionClient.requestBattery,
      sendRawCommand: witMotionClient.sendRawCommand,
    }),
    [state]
  );
}

export function useWitMotion(options?: UseWitMotionOptions): WitMotionHookResult {
  return useWitMotionState(options);
}

export type { WitMotionActionApi } from './types';
