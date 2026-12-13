import { LocalModelCard } from '@/components/localModels/LocalModelCard';
import { canRunSmartRouting } from '@/components/localModels/useSmartRoutingAddOn';
import { VOICE_ROUTER_SELECTION } from '@/constants/localModels';
import { useLocalModel } from '@/hooks/useLocalModel';
import { localRouterStore } from '@/services/localModels/modelStore';

export function SmartRoutingSection() {
  const routerModel = useLocalModel(localRouterStore);

  if (
    !routerModel.supported ||
    !(canRunSmartRouting() || routerModel.state.kind !== 'notInstalled')
  ) {
    return null;
  }

  return (
    <LocalModelCard
      store={localRouterStore}
      variant="router"
      selection={VOICE_ROUTER_SELECTION}
      allowDelete
    />
  );
}
