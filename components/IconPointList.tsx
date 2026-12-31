import type { LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

const ICON_SIZE = 22;
const DESCRIPTION_LINE_HEIGHT = 1.45;

export interface IconPoint {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
}

export function IconPointList({ points }: { points: readonly IconPoint[] }) {
  const { colors, typography } = useTheme();

  return (
    <View className="gap-5">
      {points.map(({ id, icon: Icon, title, description }) => (
        <View key={id} className="flex-row items-start gap-4">
          <View
            className="h-11 w-11 shrink-0 items-center justify-center rounded-control"
            style={{ backgroundColor: colors.tint.primary10 }}
          >
            <Icon size={ICON_SIZE} color={colors.accent.primary} />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            <Text className="text-base font-semibold text-text-primary">{title}</Text>
            <Text
              className="text-sm text-text-secondary"
              style={{ lineHeight: typography.fontSize.sm * DESCRIPTION_LINE_HEIGHT }}
            >
              {description}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
