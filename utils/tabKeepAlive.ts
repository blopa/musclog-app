import type { AppLockArea, AppLockScope, NavItemKey } from '@/constants/settings';

export const KEEP_ALIVE_TABS = 4;

export const LOW_MEMORY_KEEP_ALIVE_TABS = 2;

export const LOW_MEMORY_DEVICE_BYTES = 3.3e9;

export function keepAliveLimit(totalMemoryBytes: number | null | undefined): number {
  if (typeof totalMemoryBytes === 'number' && totalMemoryBytes > 0) {
    return totalMemoryBytes < LOW_MEMORY_DEVICE_BYTES
      ? LOW_MEMORY_KEEP_ALIVE_TABS
      : KEEP_ALIVE_TABS;
  }

  return KEEP_ALIVE_TABS;
}

export function touchKeptTab(
  order: readonly string[],
  key: string,
  limit: number
): readonly string[] {
  const max = Math.max(1, Math.floor(limit));
  if (order[0] === key && order.length <= max) {
    return order;
  }

  return [key, ...order.filter((kept) => kept !== key)].slice(0, max);
}

export function addPreloadedTab(
  order: readonly string[],
  name: string,
  limit: number
): readonly string[] {
  const max = Math.max(1, Math.floor(limit));
  return order.includes(name) || order.length >= max ? order : [...order, name];
}

const PRELOADABLE_TABS: Partial<
  Record<NavItemKey, { name: string; areas: readonly AppLockArea[] }>
> = {
  workouts: { name: 'workout/workouts', areas: ['workout'] },
  food: { name: 'nutrition/food', areas: ['nutrition'] },
  profile: { name: 'profile', areas: [] },
  progress: { name: 'progress', areas: ['progress'] },
  cycle: { name: 'cycle', areas: ['cycle'] },
  checkin: { name: 'weekly-review', areas: ['workout', 'nutrition'] },
  notes: { name: 'notes', areas: [] },
  settings: { name: 'settings', areas: [] },
};

export function tabsToPreload(
  slots: readonly NavItemKey[],
  lockScopes: readonly AppLockScope[]
): string[] {
  if (lockScopes.includes('app')) {
    return [];
  }

  return slots.flatMap((slot) => {
    const tab = PRELOADABLE_TABS[slot];
    return tab && !tab.areas.some((area) => lockScopes.includes(area)) ? [tab.name] : [];
  });
}

export function evictHiddenTabs(order: readonly string[]): readonly string[] {
  return order.length <= 1 ? order : order.slice(0, 1);
}

export function shouldRenderTab(order: readonly string[], key: string, focused: boolean): boolean {
  return focused || order.includes(key);
}
