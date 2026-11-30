import type { NavigationAction, Stack } from 'expo-router';
import type { ComponentProps } from 'react';

type StackRouterOverride = NonNullable<ComponentProps<typeof Stack>['UNSTABLE_router']>;

export const TABS_ROUTE_NAME = '(tabs)';

type StackRoutes = {
  index: number;
  routes: readonly { name: string }[];
};

export function rewriteTabsAction(state: StackRoutes, action: NavigationAction): NavigationAction {
  if (action.type !== 'NAVIGATE' && action.type !== 'PUSH' && action.type !== 'REPLACE') {
    return action;
  }

  const { payload } = action;
  if (!payload || !('name' in payload) || payload.name !== TABS_ROUTE_NAME) {
    return action;
  }

  const activeRoutes = state.routes.slice(0, state.index + 1);
  if (!activeRoutes.some((route) => route.name === TABS_ROUTE_NAME)) {
    return action;
  }

  return { ...action, type: 'NAVIGATE', payload: { ...payload, pop: true } };
}

/**
 * `UNSTABLE_router` for the outer `Stack` (`app/app/_layout.tsx`). It must stay a pure function
 * of `original`: React Navigation builds the router once. expo-router resolves an href by
 * reducing through this same router, so the nested tab state it computes is the one for the
 * existing tab navigator.
 */
export const singleTabsRouter: StackRouterOverride = (original) => ({
  getStateForAction(state, action, options) {
    const rewritten = rewriteTabsAction(state, action) as typeof action;
    return original.getStateForAction(state, rewritten, options);
  },
});
