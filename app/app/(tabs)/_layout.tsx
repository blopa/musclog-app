import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { BottomBar } from '@/components/navigation/BottomBar';
import {
  renderTabScreenLayout,
  renderTabsLayout,
  TabKeepAliveProvider,
} from '@/components/navigation/TabKeepAlive';
import { TAB_ROUTES, tabHasBar } from '@/components/navigation/tabRoutes';
import { useTheme } from '@/hooks/useTheme';

export const unstable_settings = {
  anchor: 'index',
};

const renderTabBar: NonNullable<ComponentProps<typeof Tabs>['tabBar']> = ({ state }) =>
  tabHasBar(state.routes[state.index].name) ? <BottomBar /> : null;

export default function TabsLayout() {
  const theme = useTheme();

  return (
    <TabKeepAliveProvider>
      <Tabs
        backBehavior="initialRoute"
        tabBar={renderTabBar}
        layout={renderTabsLayout}
        screenLayout={renderTabScreenLayout}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: theme.colors.background.primary },
        }}
      >
        {TAB_ROUTES.map(({ name }) => (
          <Tabs.Screen key={name} name={name} />
        ))}
      </Tabs>
    </TabKeepAliveProvider>
  );
}
