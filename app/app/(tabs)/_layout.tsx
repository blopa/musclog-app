import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import {
  renderTabScreenLayout,
  renderTabsLayout,
  TabKeepAliveProvider,
} from '@/components/navigation/TabKeepAlive';
import { TAB_ROUTES, tabHasBar } from '@/components/navigation/tabRoutes';
import { NavigationMenu } from '@/components/NavigationMenu';
import { useTheme } from '@/hooks/useTheme';

export const unstable_settings = {
  anchor: 'index',
};

const renderTabBar: NonNullable<ComponentProps<typeof Tabs>['tabBar']> = ({ state }) => (
  <NavigationMenu visible={tabHasBar(state.routes[state.index]?.name ?? '')} />
);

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
