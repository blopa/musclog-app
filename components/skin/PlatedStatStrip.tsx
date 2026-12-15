import { Text, View } from 'react-native';

import { useDisplayFont } from '@/hooks/useDisplayFont';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';

type PlatedStatStripProps = {
  stats: { label: string; value: string }[];
  blurred?: boolean;
  compact?: boolean;
};

export function PlatedStatStrip({ stats, blurred = false, compact = false }: PlatedStatStripProps) {
  const displayFont = useDisplayFont();
  const theme = useTheme();
  const skin = usePlatedSkin();

  return (
    <View className="flex-row flex-wrap">
      {stats.map((stat, index) => (
        <View
          key={stat.label}
          className={`grow py-3 ${compact ? 'px-0.5' : 'px-1'}`}
          style={{
            borderLeftColor: skin.tones.dark.outline,
            borderLeftWidth: index > 0 ? skin.outline.regular : 0,
          }}
        >
          <Text className="text-center text-xs font-semibold text-text-secondary">
            {stat.label}
          </Text>
          <Text
            className={`pr-1 text-center tabular-nums ${compact ? 'text-sm' : 'text-base'}`}
            style={[
              { color: theme.colors.text.primary },
              displayFont,
              blurred ? blurFilter(4) : undefined,
            ]}
          >
            {stat.value}
          </Text>
        </View>
      ))}
    </View>
  );
}
