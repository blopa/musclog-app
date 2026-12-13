import { Dna, Flame, Minus, TrendingDown, TrendingUp } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { useTheme } from '@/hooks/useTheme';

type PhysiologicalInsightsCardProps = {
  type: 'estrogen' | 'metabolism' | 'progesterone';
  label: string;
  value: string;
  trend: 'up' | 'down' | 'stable';
};

export function PhysiologicalInsightsCard({
  type,
  label,
  value,
  trend,
}: PhysiologicalInsightsCardProps) {
  const theme = useTheme();
  const getTrendIcon = () => {
    // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
    switch (trend) {
      case 'up':
        return <TrendingUp size={16} color={theme.colors.accent.primary} />;
      case 'down':
        return <TrendingDown size={16} color={theme.colors.status.error} />;
      default:
        return <Minus size={16} color={theme.colors.text.tertiary} />;
    }
  };

  const getIcon = () => {
    // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
    switch (type) {
      case 'estrogen':
        return <Dna size={20} color={theme.colors.accent.primary} />;
      case 'metabolism':
        return <Flame size={20} color={theme.colors.accent.primary} />;
      default:
        return null;
    }
  };

  return (
    <SkinBox className="flex-1 rounded-card border-2 border-ink/5 bg-bg-card p-5">
      <View className="mb-4 flex-row items-center justify-between">
        <Text className="text-xs font-semibold text-text-tertiary">{label}</Text>
        {getIcon()}
      </View>
      <View className="flex-row items-end justify-between">
        <Text className="text-xl font-bold capitalize text-text-primary">{value}</Text>
        {getTrendIcon()}
      </View>
    </SkinBox>
  );
}
