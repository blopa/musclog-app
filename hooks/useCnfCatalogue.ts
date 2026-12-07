import { useQuery } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';

import { cnfCatalogueStore, type CnfStoreState } from '@/services/cnf/cnfCatalogueStore';
import { type CnfSourceStatus, cnfSourceStatus } from '@/utils/cnf/cnfStatus';
import type { CnfCatalogue } from '@/utils/cnf/cnfTypes';
import { inBackground } from '@/utils/inBackground';

export function useCnfStoreState(): CnfStoreState {
  const state = useSyncExternalStore(
    cnfCatalogueStore.subscribe,
    cnfCatalogueStore.getState,
    cnfCatalogueStore.getState
  );
  const checked = state.checked;

  useEffect(() => {
    if (!checked) {
      inBackground(cnfCatalogueStore.refresh(), 'useCnfStoreState.refresh');
    }
  }, [checked]);

  return state;
}

export function useCnfCatalogue(enabled: boolean): {
  state: CnfStoreState;
  status: CnfSourceStatus;
  catalogue: CnfCatalogue | null;
} {
  const state = useCnfStoreState();

  useEffect(() => (enabled ? cnfCatalogueStore.retain() : undefined), [enabled]);

  const { data: catalogue = null } = useQuery({
    queryKey: [
      'cnf-catalogue',
      state.installed?.version ?? null,
      state.installed?.installedAt ?? null,
    ],
    queryFn: () => cnfCatalogueStore.load(),
    enabled: enabled && state.checked && state.installed !== null,
    staleTime: Infinity,
    gcTime: 0,
  });

  return {
    state,
    catalogue,
    status: cnfSourceStatus({
      enabled,
      checked: state.checked,
      installed: state.installed,
      downloading: state.downloading,
      failure: state.failure,
      catalogueLoaded: catalogue !== null,
    }),
  };
}
