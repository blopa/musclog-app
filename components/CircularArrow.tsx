import { ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';

import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

export function CircularArrow() {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return (
      <View className="h-8 w-8 items-center justify-center">
        <ChevronIndicator
          icon={ChevronRight}
          size={theme.iconSize.md}
          color={theme.colors.text.secondary}
        />
      </View>
    );
  }

  return (
    <View
      className="h-8 w-8 items-center justify-center rounded-full"
      style={{ backgroundColor: theme.colors.background.tint }}
    >
      <ChevronRight size={theme.iconSize.md} color={theme.colors.text.secondary} />
    </View>
  );
}
