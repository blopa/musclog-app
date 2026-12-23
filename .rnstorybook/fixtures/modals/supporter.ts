import { createContext, useContext } from 'react';

import { SUPPORTER_FIXTURE_STATES } from '@/components/supporter/supporterFixtureStates';
import type { UseSupporter } from '@/hooks/useSupporter';
export const SupporterFixtureContext = createContext<UseSupporter | null>(null);
const fallback = SUPPORTER_FIXTURE_STATES.find((state) => state.id === 'ready')!.build();
export function useSupporter() {
  return useContext(SupporterFixtureContext) ?? fallback;
}

export function useSupporterRecord() {
  return useSupporter().record;
}
