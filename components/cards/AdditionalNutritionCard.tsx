import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { PlatedList } from 'platework/src/skin/PlatedList';
import { isPlated } from 'platework/src/theme/skin';
import { ActivityIndicator, type StyleProp, Text, type TextStyle, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export type AdditionalNutritionRow = { key: string; label: string; value: string };

type AdditionalNutritionCardProps = {
  title?: string;
  rows?: AdditionalNutritionRow[];
  loadingLabel?: string;
  blurStyle?: StyleProp<TextStyle>;
};

export function AdditionalNutritionCard({
  title,
  rows = [],
  loadingLabel,
  blurStyle,
}: AdditionalNutritionCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);

  const renderedRows = rows.map((row) => (
    <View
      key={row.key}
      className={plated ? 'flex-row justify-between gap-3 px-4 py-3' : 'flex-row justify-between'}
    >
      <Text className="text-sm text-text-secondary">{row.label}</Text>
      <Text className="text-sm font-medium text-text-primary" style={blurStyle}>
        {row.value}
      </Text>
    </View>
  ));

  const flatLoadingClass =
    rows.length > 0
      ? 'mt-2 flex-row items-center justify-center gap-2'
      : 'flex-row items-center justify-center gap-2';
  const loading = loadingLabel ? (
    <View
      key="loading"
      className={plated ? 'flex-row items-center justify-center gap-2 px-4 py-3' : flatLoadingClass}
    >
      <ActivityIndicator size="small" color={theme.colors.accent.primary} />
      <Text className="text-xs text-text-secondary">{loadingLabel}</Text>
    </View>
  ) : null;

  const band = isPlated(theme.skin) ? theme.skin.tones.cyan : undefined;

  if (band) {
    return (
      <PlatedList
        style={{ marginTop: theme.spacing.margin.base }}
        header={
          title ? (
            <View className="px-4 py-3" style={{ backgroundColor: band.fill }}>
              <Text className="text-base" style={[{ color: band.ink }, displayFont]}>
                {title}
              </Text>
            </View>
          ) : undefined
        }
      >
        {renderedRows}
        {loading}
      </PlatedList>
    );
  }

  return (
    <View className="mt-4 rounded-card border border-border-light bg-bg-tint p-4">
      {title ? (
        <Text className="mb-3 text-sm font-semibold text-text-secondary">{title}</Text>
      ) : null}
      <View className="gap-2">
        {renderedRows}
        {loading}
      </View>
    </View>
  );
}
