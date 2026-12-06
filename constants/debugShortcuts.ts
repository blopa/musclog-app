import { WEEKLY_REVIEW_ROUTE } from '@/constants/weeklyReviewRoute';

export type DebugShortcut = {
  name: string;
  route: string;
  category: string;
};

export const DEBUG_SHORTCUTS: readonly DebugShortcut[] = [
  { name: 'Home', route: '/app/', category: 'Main' },
  { name: 'Profile', route: '/app/profile', category: 'Main' },
  { name: 'Food', route: '/app/nutrition/food', category: 'Nutrition' },
  {
    name: 'Nutrition Check-in List',
    route: WEEKLY_REVIEW_ROUTE,
    category: 'Nutrition',
  },
  { name: 'Workouts', route: '/app/workout/workouts', category: 'Workout' },
  { name: 'Workout Session', route: '/app/workout/workout-session', category: 'Workout' },
  { name: 'Workout Summary', route: '/app/workout/workout-summary', category: 'Workout' },
  { name: 'Rest Timer', route: '/app/workout/rest-timer', category: 'Workout' },
  { name: 'Rest Over', route: '/app/workout/rest-over', category: 'Workout' },
  { name: 'Landing', route: '/app/onboarding/landing', category: 'Onboarding' },
  {
    name: 'Personalized: Preferences',
    route: '/app/onboarding/personalized-preferences',
    category: 'Onboarding',
  },
  {
    name: 'Personalized: Experience',
    route: '/app/onboarding/personalized-experience',
    category: 'Onboarding',
  },
  {
    name: 'Personalized: Goals',
    route: '/app/onboarding/personalized-goals',
    category: 'Onboarding',
  },
  {
    name: 'Personalized: Body Stats',
    route: '/app/onboarding/personalized-body-stats',
    category: 'Onboarding',
  },
  {
    name: 'Personalized: Cycle',
    route: '/app/onboarding/personalized-cycle',
    category: 'Onboarding',
  },
  {
    name: 'Quick: Preferences',
    route: '/app/onboarding/quick-preferences',
    category: 'Onboarding',
  },
  { name: 'Quick: Goals', route: '/app/onboarding/quick-goals', category: 'Onboarding' },
  { name: 'Quick: Body Stats', route: '/app/onboarding/quick-body-stats', category: 'Onboarding' },
  { name: 'Nutrition Goals', route: '/app/onboarding/nutrition-goals', category: 'Onboarding' },
  {
    name: 'Nutrition Goals Results',
    route: '/app/onboarding/nutrition-goals-results',
    category: 'Onboarding',
  },
  { name: 'Cycle Setup', route: '/app/onboarding/cycle-setup', category: 'Onboarding' },
  { name: 'Coach Persona', route: '/app/onboarding/coach-persona', category: 'Onboarding' },
  { name: 'Health Connect', route: '/app/onboarding/health-connect', category: 'Onboarding' },
  { name: 'Test: Buttons', route: '/app/test/buttons', category: 'Test' },
  { name: 'Test: Cards', route: '/app/test/cards', category: 'Test' },
  { name: 'Test: Empty States', route: '/app/test/empty-states', category: 'Test' },
  { name: 'Test: Inputs', route: '/app/test/inputs', category: 'Test' },
  { name: 'Test: Loggy', route: '/app/test/loggy', category: 'Test' },
  { name: 'Test: Modals', route: '/app/test/modals', category: 'Test' },
  { name: 'Test: Graphs', route: '/app/test/graphs', category: 'Test' },
  { name: 'Test: Snackbar', route: '/app/test/snackbar', category: 'Test' },
  { name: 'Test: BLE Sensor', route: '/app/test/witmotion', category: 'Test' },
  { name: 'Test: Scale capture', route: '/app/test/scale-capture', category: 'Test' },
  { name: 'Test: Reps Recording', route: '/app/test/reps-recording', category: 'Test' },
  { name: 'Test: Nutrition Debug', route: '/app/test/nutrition-debug', category: 'Test' },
  { name: 'Test: Optical Transfer', route: '/app/test/optical-bench', category: 'Test' },
  { name: 'Test: On-device AI', route: '/app/test/local-ai-bench', category: 'Test' },
  { name: 'Test: Speech to text', route: '/app/test/stt-bench', category: 'Test' },
];

export function groupDebugShortcuts(
  shortcuts: readonly DebugShortcut[]
): { category: string; shortcuts: DebugShortcut[] }[] {
  const groups = new Map<string, DebugShortcut[]>();

  for (const shortcut of shortcuts) {
    const group = groups.get(shortcut.category);
    if (group) {
      group.push(shortcut);
    } else {
      groups.set(shortcut.category, [shortcut]);
    }
  }

  return [...groups].map(([category, grouped]) => ({ category, shortcuts: grouped }));
}
