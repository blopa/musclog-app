import { type Href, useRouter } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { NavigationMenu } from '@/components/NavigationMenu';
import { ScreenLayout } from '@/components/ScreenLayout';
import { DEBUG_SHORTCUTS, groupDebugShortcuts } from '@/constants/debugShortcuts';
import { useTheme } from '@/hooks/useTheme';

const SHORTCUT_GROUPS = groupDebugShortcuts(DEBUG_SHORTCUTS);

export default function DebugShortcutsScreen() {
  const theme = useTheme();
  const router = useRouter();

  return (
    <ScreenLayout bottomBar={<NavigationMenu />}>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="gap-6 p-4">
          <View>
            <Text className="mb-2 text-2xl font-bold text-text-primary">Debug shortcuts</Text>
            <Text className="text-text-secondary">Quick links to all screens for debugging</Text>
          </View>

          {SHORTCUT_GROUPS.map(({ category, shortcuts }) => (
            <View
              key={category}
              className="gap-2 rounded-control border border-border-accent bg-bg-tint p-4"
            >
              <Text className="mb-1 text-xs font-semibold uppercase text-text-tertiary">
                {category}
              </Text>
              {shortcuts.map((shortcut) => (
                <Pressable
                  key={shortcut.route}
                  accessibilityRole="button"
                  className="flex-row items-center justify-between rounded-control border border-border-light bg-bg-primary p-3"
                  onPress={() => router.navigate(shortcut.route as Href)}
                >
                  <Text className="flex-1 text-base font-medium text-text-primary">
                    {shortcut.name}
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <Text className="text-xs text-text-tertiary">{shortcut.route}</Text>
                    <ArrowRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
                  </View>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </ScreenLayout>
  );
}
