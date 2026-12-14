import { View } from 'react-native';

import { ScreenLayout } from '@/components/ScreenLayout';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import { useTheme } from '@/hooks/useTheme';

export function AiSetupLoading() {
  const theme = useTheme();

  return (
    <ScreenLayout>
      <View className="flex-1 items-center justify-center">
        <ThemedActivityIndicator color={theme.colors.accent.primary} />
      </View>
    </ScreenLayout>
  );
}
