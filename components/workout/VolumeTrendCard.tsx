import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { LineChart } from '@/components/charts/LineChart';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinTag } from '@/components/theme/SkinTag';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';
import { isPlated } from '@/utils/skin';
import type { VolumeTrend } from '@/utils/volumeTrend';

type VolumeTrendCardProps = {
  trend: VolumeTrend;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
};

export function VolumeTrendCard({
  trend: { percentage, data, labels },
  onInteractionStart,
  onInteractionEnd,
}: VolumeTrendCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const title = t('workoutDetail.volumeTrend');
  const change = t('workoutDetail.volumeTrendPercentage', {
    percentage: formatInteger(percentage, { signDisplay: 'exceptZero' }),
  });
  const chart = (
    <LineChart
      data={data}
      height={128}
      chartWidth={400}
      chartHeight={100}
      xDomain={[0, Math.max(data.length - 1, 1)]}
      lineColor={theme.colors.accent.primary}
      areaColor={addOpacityToHex(theme.colors.accent.primary, 0.3)}
      xAxisLabels={labels}
      marginTop={8}
      marginBottom={8}
      onInteractionStart={onInteractionStart}
      onInteractionEnd={onInteractionEnd}
    />
  );

  if (isPlated(theme.skin)) {
    return (
      <PlatedBandCard
        tone="cyan"
        title={title}
        trailing={<SkinTag tone="highlight" label={change} />}
      >
        <View style={{ padding: theme.spacing.padding.base }}>{chart}</View>
      </PlatedBandCard>
    );
  }

  return (
    <GenericCard variant="flat">
      <View style={{ padding: theme.spacing.padding.base }}>
        <View className="mb-4 flex-row items-center justify-between">
          <Text className="text-sm font-semibold text-text-primary">{title}</Text>
          <View
            className="rounded-tag px-2 py-0.5"
            style={{ backgroundColor: theme.colors.accent.primary10 }}
          >
            <Text className="text-xs font-semibold text-accent-primary">{change}</Text>
          </View>
        </View>
        {chart}
      </View>
    </GenericCard>
  );
}
