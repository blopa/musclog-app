import { Tabs } from 'expo-router';

import { renderTabScreenLayout, TabKeepAliveProvider } from '@/components/navigation/TabKeepAlive';
import { useTheme } from '@/hooks/useTheme';

export const unstable_settings = {
  anchor: 'index',
};

/**
 * Every screen in this folder, Home first. expo-router only shows a tab that is DECLARED here: a
 * screen left out is "hidden", and focusing it is redirected straight back to Home, so a new tab
 * screen must be added to this list (`components/navigation/__tests__/destinationNavigation.test.ts`).
 */
const TAB_ROUTE_NAMES = [
  'index',
  'nutrition/food',
  'workout/workouts',
  'profile',
  'progress',
  'cycle',
  'weekly-review',
  'notes',
  'settings',
] as const;

const renderNoTabBar = () => null;

export default function TabsLayout() {
  const theme = useTheme();

  return (
    <TabKeepAliveProvider>
      <Tabs
        backBehavior="initialRoute"
        tabBar={renderNoTabBar}
        screenLayout={renderTabScreenLayout}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: theme.colors.background.primary },
        }}
      >
        {TAB_ROUTE_NAMES.map((name) => (
          <Tabs.Screen key={name} name={name} />
        ))}
      </Tabs>
    </TabKeepAliveProvider>
  );
}
