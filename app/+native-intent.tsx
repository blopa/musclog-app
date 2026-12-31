import { WIDGET_ACTIONS, type WidgetAction } from '@/constants/widgetDeepLinks';
import { LINK_REDIRECT } from '@/utils/cloud/apiContract';
import { isOnboardingCompleted } from '@/utils/onboardingService';
import { OPEN_LINK_ROUTES, parseOpenLink } from '@/utils/openLink';
import { setPendingOpenLink } from '@/utils/openLinkInbox';

// This file intercepts native deep link intents before Expo Router processes them.
// On cold start, imperative router.navigate() before the Root Layout mounts causes:
// "Attempted to navigate before mounting the Root Layout component"
//
// Every action is rewritten to the route that handles it, for a cold and a warm start alike. A raw
// `?action=` link would resolve to `/`, which unmounts all of `app/app` under the root `<Slot />`.
// - open-camera: `/app/camera`, a screen that only opens the camera and then leaves for Home.
// - open-nutrition / open-cycle / open-home / open-progress: the screen itself.
// - open-add-food: the food diary, with the add-food sheet asked for once per tap (`openKey`).
// - open links (`https://musclog.app/open#workout=...`, utils/openLink.ts): the payload is stashed
//   for the screen that owns it and the route is that screen.

const ACTION_ROUTES: Record<WidgetAction, () => string> = {
  [WIDGET_ACTIONS.SmartCamera]: () => '/app/camera',
  [WIDGET_ACTIONS.Nutrition]: () => '/app/nutrition/food',
  [WIDGET_ACTIONS.Cycle]: () => '/app/cycle',
  [WIDGET_ACTIONS.LogFood]: () => `/app/nutrition/food?open=addFood&openKey=${Date.now()}`,
  [WIDGET_ACTIONS.ActivityHeatmap]: () => '/app',
  [WIDGET_ACTIONS.BalanceScores]: () => '/app/progress',
};

export const redirectSystemPath = async ({ path, initial }: { path: string; initial: boolean }) => {
  try {
    if (path.startsWith(LINK_REDIRECT)) {
      return initial ? '/app' : null;
    }

    const open = parseOpenLink(path);
    if (open.matches) {
      if (!(await isOnboardingCompleted())) {
        return null;
      }

      setPendingOpenLink(open.link);
      return open.link ? OPEN_LINK_ROUTES[open.link.kind] : '/app';
    }

    if (path.includes('action=')) {
      const fullUrl = `http://localhost${path.startsWith('/') ? path : `/${path}`}`;
      const url = new URL(fullUrl);
      const action = url.searchParams.get('action');

      if (!action || !Object.hasOwn(ACTION_ROUTES, action)) {
        console.warn(`[redirectSystemPath] Ignoring invalid deep link action: ${action}`);
        return path;
      }

      const completed = await isOnboardingCompleted();
      if (!completed) {
        return null;
      }

      return ACTION_ROUTES[action as WidgetAction]();
    }
  } catch {}

  return path;
};
