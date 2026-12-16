import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { StatStrip } from '@/components/StatStrip';
import { Button } from '@/components/theme/Button';
import { MenuButton } from '@/components/theme/MenuButton';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { isPlated } from '@/utils/skin';

type DailyIntakeCardProps = {
  consumed: number;
  macros: { protein: number; carbs: number; fats: number; fiber: number };
  alcohol?: number;
  nutritionDisplay?: string;
  intuitiveMode?: boolean;
  menu?: {
    onPress: () => void;
    accessibilityLabel: string;
    testID?: string;
  };
  prompt?: {
    note?: string;
    label: string;
    onPress: () => void;
    testID?: string;
  };
};

export function DailyIntakeCard({
  consumed,
  macros,
  alcohol = 0,
  nutritionDisplay = '11111',
  intuitiveMode = false,
  menu,
  prompt,
}: DailyIntakeCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const [showCarbs, showProtein, showFats, showFiber, showAlcohol] = [0, 1, 2, 3, 4].map(
    (index) => nutritionDisplay[index] !== '0'
  );
  const roundedAlcohol = Math.round(alcohol);

  const items = [
    { key: 'protein', shown: showProtein, label: t('dailySummaryCard.protein') },
    { key: 'carbs', shown: showCarbs, label: t('dailySummaryCard.carbs') },
    { key: 'fats', shown: showFats, label: t('dailySummaryCard.fats') },
    { key: 'fiber', shown: showFiber, label: t('dailySummaryCard.fiber') },
  ] as const;

  return (
    <GenericCard
      variant="hero"
      decor={[
        { shape: 'sparks', tone: 'pink', anchor: 'topRight', size: 20 },
        { shape: 'squiggle', tone: 'yellow', anchor: 'bottomLeft', size: 30 },
      ]}
    >
      <View
        className="gap-3 p-4"
        style={plated ? { paddingTop: 28, paddingBottom: 28 } : undefined}
      >
        <View className="flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row items-start gap-1">
            <Text
              className="text-4xl font-bold tabular-nums"
              style={{
                color: theme.colors.colorfulCard.ink,
                ...(plated ? { ...displayFont, paddingRight: 4 } : {}),
                ...(intuitiveMode ? blurFilter(8) : {}),
              }}
            >
              {intuitiveMode ? '00' : formatEnergy(Math.round(consumed))}
            </Text>
            <View style={{ marginTop: theme.spacing.margin.md }}>
              <Text
                className="font-semibold"
                style={{
                  fontSize: theme.typography.fontSize.sm,
                  color: theme.colors.colorfulCard.inkSecondary,
                }}
              >
                {unitLabel}
              </Text>
              <Text
                className="font-semibold"
                style={{
                  fontSize: theme.typography.fontSize.xs,
                  color: theme.colors.colorfulCard.inkSecondary,
                }}
              >
                {t('dailySummaryCard.eaten')}
              </Text>
            </View>
          </View>
          {menu ? <MenuButton {...menu} size="sm" color={theme.colors.colorfulCard.ink} /> : null}
        </View>

        <StatStrip
          items={items
            .filter((item) => item.shown)
            .map((item) => ({
              key: item.key,
              label: item.label,
              value: intuitiveMode ? '0' : formatInteger(Math.round(macros[item.key])),
              unit: t('common.units.g'),
              valueColor: theme.colors.colorfulCard.ink,
              valueStyle: intuitiveMode ? blurFilter(4) : undefined,
            }))}
          palette={{
            background: theme.colors.colorfulCard.panel,
            border: theme.colors.text.primary30,
            label: theme.colors.colorfulCard.inkSecondary,
            unit: theme.colors.colorfulCard.inkSecondary,
          }}
        />

        {showAlcohol && roundedAlcohol > 0 ? (
          <Text
            className="font-medium"
            style={{
              fontSize: theme.typography.fontSize.xxs,
              color: theme.colors.colorfulCard.inkSecondary,
            }}
          >
            {t('dailySummaryCard.alcohol')}{' '}
            {t('common.weightFormatG', {
              value: intuitiveMode ? 0 : formatInteger(roundedAlcohol),
            })}
          </Text>
        ) : null}

        {prompt && !intuitiveMode ? (
          <View className="gap-2 pt-1">
            {prompt.note ? (
              <Text
                className="text-sm font-medium"
                style={{ color: theme.colors.colorfulCard.inkSecondary }}
              >
                {prompt.note}
              </Text>
            ) : null}
            <Button
              label={prompt.label}
              onPress={prompt.onPress}
              testID={prompt.testID}
              variant="accent"
              size="sm"
              width="full"
            />
          </View>
        ) : null}
      </View>
    </GenericCard>
  );
}
