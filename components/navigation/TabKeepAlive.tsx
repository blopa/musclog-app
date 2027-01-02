import * as Device from 'expo-device';
import { useIsFocused, useNavigation } from 'expo-router';
import {
  createContext,
  type ReactElement,
  type ReactNode,
  startTransition,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
} from 'react';
import { AppState, Platform, View } from 'react-native';

import { BarBelowContext } from '@/components/navigation/BarBelowContext';
import { ScreenFocusContext } from '@/components/navigation/ScreenFocusContext';
import { tabHasBar } from '@/components/navigation/tabRoutes';
import { ThemeFreeze } from '@/context/ThemeContext';
import { useFoodDay } from '@/hooks/useFoodDay';
import { useNavigationItems } from '@/hooks/useNavigationItems';
import { useSettings } from '@/hooks/useSettings';
import { useLastBottomBarHeight } from '@/utils/bottomBarInset';
import { scheduleIdle } from '@/utils/scheduleIdle';
import {
  addPreloadedTab,
  evictHiddenTabs,
  keepAliveLimit,
  shouldRenderTab,
  tabsToPreload,
  touchKeptTab,
} from '@/utils/tabKeepAlive';

export const PRELOAD_DELAY_MS = 500;
export const PRELOAD_GAP_MS = 500;

const limit = keepAliveLimit(Device.totalMemory);

type TabKeepAliveActions = {
  touch: (name: string) => void;
  preload: (name: string) => void;
};

const BarShowingContext = createContext(true);
const KeptTabsContext = createContext<readonly string[]>([]);
const TabKeepAliveActionsContext = createContext<TabKeepAliveActions>({
  touch: () => {},
  preload: () => {},
});

export function TabKeepAliveProvider({ children }: { children: ReactNode }) {
  const [kept, setKept] = useState<readonly string[]>([]);
  const touch = useCallback(
    (name: string) => setKept((order) => touchKeptTab(order, name, limit)),
    []
  );
  const preload = useCallback(
    (name: string) => setKept((order) => addPreloadedTab(order, name, limit)),
    []
  );
  const actions = useMemo(() => ({ touch, preload }), [touch, preload]);

  /**
   * When the OS says memory is short, unmount every hidden tab. Only iOS forwards that warning to
   * JavaScript: React Native's Android `AppStateModule` never emits `memoryWarning`, so Android
   * relies on the RAM-sized limit alone.
   */
  useEffect(() => {
    if (Platform.OS !== 'ios') {
      return;
    }

    const subscription = AppState.addEventListener('memoryWarning', () => {
      setKept(evictHiddenTabs);
    });
    return () => subscription.remove();
  }, []);

  return (
    <TabKeepAliveActionsContext value={actions}>
      <KeptTabsContext value={kept}>{children}</KeptTabsContext>
    </TabKeepAliveActionsContext>
  );
}

function TabKeepAlive({ name, children }: { name: string; children: ReactNode }) {
  const focused = useIsFocused();
  const kept = use(KeptTabsContext);
  const { touch } = use(TabKeepAliveActionsContext);
  const hasBar = tabHasBar(name);
  const barShowing = use(BarShowingContext);
  const barHeight = useLastBottomBarHeight();
  const { dayStartMinutes } = useFoodDay();
  const remountKey = name === 'settings' ? name : dayStartMinutes;

  useEffect(() => {
    if (focused) {
      touch(name);
    }
  }, [focused, name, touch]);

  return shouldRenderTab(kept, name, focused) ? (
    <BarBelowContext value={hasBar}>
      <ScreenFocusContext value={focused}>
        <View
          key={remountKey}
          className="flex-1"
          style={{ paddingBottom: hasBar && !barShowing ? barHeight : 0 }}
        >
          <ThemeFreeze frozen={!focused}>{children}</ThemeFreeze>
        </View>
      </ScreenFocusContext>
    </BarBelowContext>
  ) : null;
}

export function renderTabScreenLayout({
  route,
  children,
}: {
  route: { name: string };
  children: ReactElement;
}): ReactElement {
  return <TabKeepAlive name={route.name}>{children}</TabKeepAlive>;
}

export function renderTabsLayout({
  state,
  children,
}: {
  state: { index: number; routes: readonly { name: string }[] };
  children: ReactNode;
}): ReactElement {
  return (
    <BarShowingContext value={tabHasBar(state.routes[state.index]?.name ?? '')}>
      {children}
    </BarShowingContext>
  );
}

export function usePreloadTabs() {
  const navigation = useNavigation<{ preload: (name: string) => void }>();
  const { preload } = use(TabKeepAliveActionsContext);
  const { rawSlots } = useNavigationItems();
  const { appLockScopes, appLockScopesPending } = useSettings();
  const names = appLockScopesPending
    ? ''
    : tabsToPreload([rawSlots[1], rawSlots[2], rawSlots[3]], appLockScopes).join(' ');

  const preloadTab = useEffectEvent((name: string) => {
    navigation.preload(name);
    startTransition(() => preload(name));
  });

  useEffect(() => {
    const cancels: (() => void)[] = [];
    const timers = names
      .split(' ')
      .filter(Boolean)
      .map((name, index) =>
        setTimeout(
          () => cancels.push(scheduleIdle(() => preloadTab(name))),
          PRELOAD_DELAY_MS + index * PRELOAD_GAP_MS
        )
      );
    return () => {
      timers.forEach(clearTimeout);
      cancels.forEach((cancel) => cancel());
    };
  }, [names]);
}
