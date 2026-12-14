import { ActivityIndicator, View } from 'react-native';

import { ScreenLayout } from '@/components/ScreenLayout';
import { useTheme } from '@/hooks/useTheme';

export function AiSetupLoading() {
  const theme = useTheme();

  return (
    <ScreenLayout>
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color={theme.colors.accent.primary} />
      </View>
    </ScreenLayout>
  );
}
