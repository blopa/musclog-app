import { GenericCard } from 'platework/src/components/GenericCard';
import { FlexRules } from 'platework/src/skin/FlexRules';
import { PlatedSectionHeading } from 'platework/src/skin/PlatedSectionHeading';
import { PlatedStatTile } from 'platework/src/skin/PlatedStatTile';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ProgressInsights } from '@/database/services/ProgressService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useTheme } from '@/hooks/useTheme';

import {
  buildProgressInsightGroups,
  type InsightEmphasis,
  type InsightFigure,
  type InsightGroup,
} from './progressInsightGroups';

const EMPHASIS_CLASS: Record<InsightEmphasis, string> = {
  accent: 'text-accent-primary',
  plain: 'text-text-primary',
  good: 'text-status-success',
  bad: 'text-status-error',
};

function platedRows({ headline, figures, platedPerRow = figures.length }: InsightGroup) {
  const rows = headline ? [[headline]] : [];
  for (let start = 0; start < figures.length; start += platedPerRow) {
    rows.push(figures.slice(start, start + platedPerRow));
  }

  return rows;
}

function PlatedInsightGroup({ group }: { group: InsightGroup }) {
  return (
    <View className="gap-3">
      {group.title ? (
        <View className="gap-2">
          <PlatedSectionHeading label={group.title} />
          {group.subtitle ? (
            <Text className="text-xs text-text-secondary">{group.subtitle}</Text>
          ) : null}
        </View>
      ) : null}
      {platedRows(group).map((figures) => (
        <FlexRules key={figures.map((figure) => figure.label).join()} mode="strict">
          <View className="flex-row gap-3">
            {figures.map(({ label, value, unit, detail, tone }) => (
              <PlatedStatTile
                key={label}
                centered
                label={label}
                value={unit ? `${value} ${unit}` : value}
                detail={detail}
                tone={tone}
              />
            ))}
          </View>
        </FlexRules>
      ))}
    </View>
  );
}

function FlatInsightFigure({
  figure: { label, value, unit, detail, emphasis },
  ruled,
  compactLabel,
}: {
  figure: InsightFigure;
  ruled: boolean;
  compactLabel: boolean;
}) {
  return (
    <View
      className={`flex-1 items-center justify-center p-2 ${ruled ? 'border-r border-border-light' : ''}`}
    >
      <Text
        className={`text-center text-text-tertiary ${compactLabel ? 'text-[10px]' : 'text-xs'}`}
      >
        {label}
      </Text>
      <View className="flex-row flex-wrap items-baseline justify-center">
        <Text className={`text-lg font-semibold tabular-nums ${EMPHASIS_CLASS[emphasis]}`}>
          {value}
        </Text>
        {unit ? <Text className="ml-1 text-xs font-medium text-text-tertiary">{unit}</Text> : null}
      </View>
      {detail ? <Text className="text-center text-[10px] text-text-tertiary">{detail}</Text> : null}
    </View>
  );
}

function FlatInsightGroup({ group }: { group: InsightGroup }) {
  const { title, subtitle, headline, figures, ruled = false, compactLabels = false } = group;

  return (
    <GenericCard variant="flat" containerStyle={{ marginBottom: 16 }}>
      <View className="p-2">
        {title ? (
          <Text
            className={`ml-2 mt-2 text-sm font-semibold text-text-primary ${subtitle ? 'mb-1' : 'mb-2'}`}
          >
            {title}
          </Text>
        ) : null}
        {subtitle ? <Text className="mb-2 ml-2 text-xs text-text-tertiary">{subtitle}</Text> : null}
        {headline ? (
          <View className="border-b border-border-light py-3">
            <Text className="text-center text-xs text-text-tertiary">{headline.label}</Text>
            <Text
              className={`text-center text-xl font-semibold tabular-nums ${EMPHASIS_CLASS[headline.emphasis]}`}
            >
              {headline.value} {headline.unit}
            </Text>
          </View>
        ) : null}
        <View className="flex-row flex-wrap">
          {figures.map((figure, index) => (
            <FlatInsightFigure
              key={figure.label}
              figure={figure}
              ruled={Boolean(ruled && index < figures.length - 1)}
              compactLabel={compactLabels}
            />
          ))}
        </View>
      </View>
    </GenericCard>
  );
}

interface ProgressInsightsSectionProps {
  insights: ProgressInsights;
}

export function ProgressInsightsSection({ insights }: ProgressInsightsSectionProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatDecimal } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const hideIntake = useHidesIntake();
  const groups = buildProgressInsightGroups(insights, {
    t,
    formatDecimal,
    formatEnergy,
    unitLabel,
    hideIntake,
  });

  if (isPlated(theme.skin)) {
    return (
      <View className="mb-4 gap-6">
        {groups.map((group) => (
          <PlatedInsightGroup key={group.key} group={group} />
        ))}
      </View>
    );
  }

  return (
    <View>
      {groups.map((group) => (
        <FlatInsightGroup key={group.key} group={group} />
      ))}
    </View>
  );
}
