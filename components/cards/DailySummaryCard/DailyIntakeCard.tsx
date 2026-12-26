import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { StatStrip } from '@/components/StatStrip';
import { Button } from '@/components/theme/Button';
import { MenuButton } from '@/components/theme/MenuButton';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

import { SummaryHeadline } from './SummaryHeadline';
import { parseNutritionDisplay } from './utils';

type DailyIntakeCardProps = {
  consumed: number;
  macros: { protein: number; carbs: number; fats: number; fiber: number };
  alcohol?: number;
  nutritionDisplay?: string;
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
  menu,
  prompt,
}: DailyIntakeCardProps) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const { showCarbs, showProtein, showFats, showFiber, showAlcohol } =
    parseNutritionDisplay(nutritionDisplay);
  const roundedAlcohol = Math.round(alcohol);
  const intake = useIntakeMask();

  const items = [
    { key: 'protein', shown: showProtein, label: t('dailySummaryCard.protein') },
    { key: 'carbs', shown: showCarbs, label: t('dailySummaryCard.carbsNet') },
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
          <View className="min-w-0 flex-1">
            <SummaryHeadline
              value={intake.mask(formatEnergy(Math.round(consumed)))}
              blurStyle={intake.heavyBlur}
              lines={[unitLabel, t('dailySummaryCard.eaten')]}
            />
          </View>
          {menu ? <MenuButton {...menu} size="sm" color={theme.colors.colorfulCard.ink} /> : null}
        </View>

        <StatStrip
          flat
          items={items
            .filter((item) => item.shown)
            .map((item) => ({
              key: item.key,
              label: item.label,
              value: intake.mask(formatInteger(Math.round(macros[item.key]))),
              unit: t('common.units.g'),
              valueColor: theme.colors.colorfulCard.ink,
              valueStyle: intake.blur,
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
            style={[
              {
                fontSize: theme.typography.fontSize.xxs,
                color: theme.colors.colorfulCard.inkSecondary,
              },
              intake.blur,
            ]}
          >
            {t('dailySummaryCard.alcohol')}{' '}
            {t('common.weightFormatG', {
              value: intake.mask(formatInteger(roundedAlcohol)),
            })}
          </Text>
        ) : null}

        {prompt && !intake.isHidden ? (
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
