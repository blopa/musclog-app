import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { LocalModelCard } from '@/components/localModels/LocalModelCard';
import { VOICE_ROUTER_MODEL } from '@/constants/localModels';
import { useLocalModel } from '@/hooks/useLocalModel';
import { localRouterStore } from '@/services/localModels/modelStore';
import { evaluateLocalModelDevice } from '@/utils/localModels/deviceGate';
import type { LocalModelSelection } from '@/utils/localModels/install';

const SELECTION: LocalModelSelection = { withProjector: false };

export function SmartRoutingSection() {
  const routerModel = useLocalModel(localRouterStore);
  const deviceOk = evaluateLocalModelDevice({
    platform: Platform.OS,
    totalMemoryBytes: Device.totalMemory,
    cpuArchitectures: Device.supportedCpuArchitectures,
    minRamBytes: VOICE_ROUTER_MODEL.minRamBytes,
  }).ok;

  if (!routerModel.supported || !(deviceOk || routerModel.state.kind !== 'notInstalled')) {
    return null;
  }

  return (
    <LocalModelCard store={localRouterStore} variant="router" selection={SELECTION} allowDelete />
  );
}
