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
// - open-nutrition / open-cycle / open-home: the screen itself.
// - open-add-food: the food diary, with the add-food sheet asked for once per tap (`openKey`).
// - open links (`https://musclog.app/open#workout=...`, utils/openLink.ts): the payload is stashed
//   for the screen that owns it and the route is that screen.

const VALID_ACTIONS = [
  'open-camera',
  'open-nutrition',
  'open-cycle',
  'open-home',
  'open-add-food',
] as const;
type ValidAction = (typeof VALID_ACTIONS)[number];

function isValidAction(action: string | null): action is ValidAction {
  if (!action) {
    return false;
  }

  return VALID_ACTIONS.includes(action as ValidAction);
}

export const redirectSystemPath = async ({ path, initial }: { path: string; initial: boolean }) => {
  try {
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

      if (!isValidAction(action)) {
        console.warn(`[redirectSystemPath] Ignoring invalid deep link action: ${action}`);
        return path;
      }

      const completed = await isOnboardingCompleted();
      if (!completed) {
        return null;
      }

      if (action === 'open-camera') {
        return '/app/camera';
      }

      if (action === 'open-nutrition') {
        return '/app/nutrition/food';
      }

      if (action === 'open-cycle') {
        return '/app/cycle';
      }

      if (action === 'open-add-food') {
        return `/app/nutrition/food?open=addFood&openKey=${Date.now()}`;
      }

      if (action === 'open-home') {
        return '/app';
      }
    }
  } catch {}

  return path;
};
