import { action } from 'storybook/actions';

import type { NavItemKey } from '@/constants/settings';
import type { UseNavigationItemsResult } from '@/hooks/useNavigationItems';
const setNavSlotAction = action('Preview nav slot updated');
export function isNavItemAvailable(item: NavItemKey, isCycleActive: boolean) {
  return item !== 'cycle' || isCycleActive;
}

export function useNavigationItems(): UseNavigationItemsResult {
  return {
    rawSlots: { 1: 'food', 2: 'workouts', 3: 'progress' },
    isAiConfigured: false,
    isCycleActive: true,
    hasPendingCheckin: false,
    setNavSlot: async (slot, item) => {
      setNavSlotAction(slot, item);
    },
  };
}
