import { createContext, useContext } from 'react';

import { PREMIUM_FIXTURE_STATES } from '@/components/premium/premiumFixtureStates';
import type { UsePremium } from '@/hooks/usePremium';
export const PremiumFixtureContext = createContext<UsePremium | null>(null);
const fallback = PREMIUM_FIXTURE_STATES.find((state) => state.id === 'not-subscribed')!.build();
export function usePremium() {
  return useContext(PremiumFixtureContext) ?? fallback;
}
