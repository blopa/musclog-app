import { useCallback, useEffect, useMemo, useRef } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { NAV_ITEM_KEYS, type NavItemKey } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';

import { useMenstrualCycle } from './useMenstrualCycle';
import { useSettings } from './useSettings';

type SlotNumber = 1 | 2 | 3;

export type UseNavigationItemsResult = {
  rawSlots: Record<SlotNumber, NavItemKey>;
  isAiConfigured: boolean;
  isCycleActive: boolean;
  hasPendingCheckin: boolean;
  setNavSlot: (slot: SlotNumber, item: NavItemKey) => Promise<void>;
};

const ALWAYS_AVAILABLE_ITEMS: NavItemKey[] = NAV_ITEM_KEYS.filter((item) => item !== 'cycle');

export function isNavItemAvailable(item: NavItemKey, isCycleActive: boolean): boolean {
  return item !== 'cycle' || isCycleActive;
}

function ensureValidSlots(
  slots: Record<SlotNumber, NavItemKey>,
  isCycleActive: boolean
): Record<SlotNumber, NavItemKey> {
  const result: Record<SlotNumber, NavItemKey> = { ...slots };
  const usedItems = new Set<NavItemKey>();

  ([1, 2, 3] as SlotNumber[]).forEach((slot) => {
    const item = slots[slot];
    if (isNavItemAvailable(item, isCycleActive)) {
      usedItems.add(item);
    }
  });

  ([1, 2, 3] as SlotNumber[]).forEach((slot) => {
    const item = slots[slot];
    if (!isNavItemAvailable(item, isCycleActive)) {
      const fallback = ALWAYS_AVAILABLE_ITEMS.find((fallbackItem) => !usedItems.has(fallbackItem));
      if (fallback) {
        result[slot] = fallback;
        usedItems.add(fallback);
      } else {
        result[slot] = ALWAYS_AVAILABLE_ITEMS[0];
      }
    }
  });

  return result;
}

export function useNavigationItems(): UseNavigationItemsResult {
  const { isAiConfigured, navSlot1, navSlot2, navSlot3 } = useSettings();
  const { isActive: isCycleActive } = useMenstrualCycle();

  const rawSlots = useMemo(
    () => ({ 1: navSlot1, 2: navSlot2, 3: navSlot3 }),
    [navSlot1, navSlot2, navSlot3]
  );

  const validSlots = useMemo(
    () => ensureValidSlots(rawSlots, isCycleActive),
    [rawSlots, isCycleActive]
  );

  const slotsRef = useRef<Record<SlotNumber, NavItemKey>>(validSlots);

  useEffect(() => {
    slotsRef.current = validSlots;
  }, [validSlots]);

  const setNavSlot = useCallback(async (slot: SlotNumber, item: NavItemKey) => {
    const current = { ...slotsRef.current };
    const otherSlots = ([1, 2, 3] as SlotNumber[]).filter((s) => s !== slot);
    const swapSlot = otherSlots.find((s) => current[s] === item);

    if (swapSlot) {
      await SettingsService.swapNavSlots(slot, item, swapSlot, current[slot]);
    } else {
      await SettingsService.set(SETTINGS[`navSlot${slot}`], item);
    }
  }, []);

  return {
    rawSlots: validSlots,
    isAiConfigured,
    isCycleActive,
    hasPendingCheckin: false,
    setNavSlot,
  };
}
