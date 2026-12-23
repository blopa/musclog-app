import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';
import { action } from 'storybook/actions';

const navigateAction = action('Preview navigation (no actual route)');
const route = (href?: unknown) => navigateAction(href);
export const router = {
  navigate: route,
  push: route,
  replace: route,
  back: () => route('back'),
  dismiss: () => route('dismiss'),
  dismissAll: () => route('dismissAll'),
  dismissTo: route,
  canGoBack: () => true,
  canDismiss: () => true,
  setParams: route,
  reload: () => route('reload'),
};
export function useRouter() {
  return router;
}

export function usePathname() {
  return '/en';
}

export function useSegments() {
  return ['app'];
}

export function useLocalSearchParams() {
  return {};
}

export function useGlobalSearchParams() {
  return {};
}

export function useRootNavigationState() {
  return { key: 'storybook', routes: [] };
}

export function useNavigation() {
  return {
    ...router,
    addListener: () => () => undefined,
    isFocused: () => true,
    setOptions: route,
    getState: useRootNavigationState,
  };
}

export function useFocusEffect() {}

export function useIsFocused() {
  return true;
}

export function Link({
  children,
  href,
  asChild,
}: {
  children?: ReactNode;
  href: unknown;
  asChild?: boolean;
}) {
  if (asChild) {
    return children;
  }

  return (
    <Pressable onPress={() => route(href)}>
      {typeof children === 'string' ? <Text>{children}</Text> : children}
    </Pressable>
  );
}

export function Redirect() {
  return null;
}

export function Slot() {
  return null;
}

export const Stack = Object.assign(Slot, { Screen: Slot });
export const Tabs = Object.assign(Slot, { Screen: Slot });
export default router;
