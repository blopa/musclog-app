import * as Device from 'expo-device';
import { useState } from 'react';
import { Platform } from 'react-native';

import { VOICE_ROUTER_MODEL, VOICE_ROUTER_SELECTION } from '@/constants/localModels';
import { useLocalModel } from '@/hooks/useLocalModel';
import { localRouterStore } from '@/services/localModels/modelStore';
import { isLocalModelSimulated } from '@/services/localModels/webSimulation';
import { evaluateLocalModelDevice } from '@/utils/localModels/deviceGate';
import { totalDownloadBytes } from '@/utils/localModels/install';

export function canRunSmartRouting(): boolean {
  return (
    isLocalModelSimulated() ||
    evaluateLocalModelDevice({
      platform: Platform.OS,
      totalMemoryBytes: Device.totalMemory,
      cpuArchitectures: Device.supportedCpuArchitectures,
      minRamBytes: VOICE_ROUTER_MODEL.minRamBytes,
    }).ok
  );
}

export function useSmartRoutingAddOn() {
  const router = useLocalModel(localRouterStore);
  const [checked, setChecked] = useState(true);
  const offered =
    router.supported &&
    (router.state.kind === 'notInstalled' || router.state.kind === 'failed') &&
    canRunSmartRouting();
  const included = offered && checked;
  const totalBytes = totalDownloadBytes(VOICE_ROUTER_MODEL, VOICE_ROUTER_SELECTION);

  return {
    offered,
    checked,
    setChecked,
    included,
    totalBytes,
    addedBytes: included ? totalBytes : 0,
    download: () => {
      if (included) {
        void localRouterStore.start(VOICE_ROUTER_SELECTION);
      }
    },
  };
}

export type SmartRoutingAddOn = ReturnType<typeof useSmartRoutingAddOn>;
