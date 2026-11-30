import {
  BarChart3,
  Calendar,
  ClipboardCheck,
  Dumbbell,
  type LucideIcon,
  MessageSquare,
  Settings,
  StickyNote,
  User,
  UtensilsCrossed,
} from 'lucide-react-native';

import type { NavItemKey } from '@/constants/settings';
import { WEEKLY_REVIEW_ROUTE } from '@/constants/weeklyReviewRoute';

export type NavDestination = {
  icon: LucideIcon;
  labelKey: string;
  menuLabelKey: string;
  route: null | string;
};

export const NAV_DESTINATIONS = {
  workouts: {
    icon: Dumbbell,
    labelKey: 'home.navigation.workouts',
    menuLabelKey: 'userMenu.workouts',
    route: '/app/workout/workouts',
  },
  food: {
    icon: UtensilsCrossed,
    labelKey: 'home.navigation.food',
    menuLabelKey: 'userMenu.food',
    route: '/app/nutrition/food',
  },
  profile: {
    icon: User,
    labelKey: 'home.navigation.profile',
    menuLabelKey: 'userMenu.profile',
    route: '/app/profile',
  },
  coach: {
    icon: MessageSquare,
    labelKey: 'home.navigation.coach',
    menuLabelKey: 'userMenu.coach',
    route: null,
  },
  cycle: {
    icon: Calendar,
    labelKey: 'userMenu.cycle',
    menuLabelKey: 'userMenu.cycle',
    route: '/app/cycle',
  },
  settings: {
    icon: Settings,
    labelKey: 'userMenu.settings',
    menuLabelKey: 'userMenu.settings',
    route: '/app/settings',
  },
  progress: {
    icon: BarChart3,
    labelKey: 'userMenu.progress',
    menuLabelKey: 'userMenu.progress',
    route: '/app/progress',
  },
  checkin: {
    icon: ClipboardCheck,
    labelKey: 'home.navigation.checkin',
    menuLabelKey: 'userMenu.checkin',
    route: WEEKLY_REVIEW_ROUTE,
  },
  notes: {
    icon: StickyNote,
    labelKey: 'userMenu.notes',
    menuLabelKey: 'userMenu.notes',
    route: '/app/notes',
  },
} as const satisfies Record<NavItemKey, NavDestination>;

export const HOME_ROUTE = '/app';

export function isHomePath(pathname: string): boolean {
  return pathname === HOME_ROUTE || pathname === `${HOME_ROUTE}/`;
}
