export const TAB_ROUTES = [
  { name: 'index', hasBar: true },
  { name: 'nutrition/food', hasBar: true },
  { name: 'workout/workouts', hasBar: true },
  { name: 'profile', hasBar: true },
  { name: 'progress', hasBar: false },
  { name: 'cycle', hasBar: true },
  { name: 'weekly-review', hasBar: true },
  { name: 'notes', hasBar: true },
  { name: 'settings', hasBar: false },
] as const;

export function tabHasBar(name: string): boolean {
  return TAB_ROUTES.some((route) => route.name === name && route.hasBar);
}
