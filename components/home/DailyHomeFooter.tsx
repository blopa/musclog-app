import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { UserMetricDataModal } from '@/components/modals/dataLogModals';
import { StatStrip, type StatStripCell, type StatStripItem } from '@/components/StatStrip';
import { useCircadianBurn } from '@/hooks/useCircadianBurn';
import { useDailySteps } from '@/hooks/useDailySteps';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { computeEnergyBalance } from '@/utils/energyBalance';
import { isPlated, type ToneName } from '@/utils/skin';

import { buildDailyStatCells, type StatTone } from './dailyHomeStats';

type DailyHomeFooterProps = {
  date: Date;
  tdee: number | null;
  consumedKcal: null | number;
  cardShowsEaten: boolean;
};

export function DailyHomeFooter({
  cardShowsEaten,
  consumedKcal,
  date,
  tdee,
}: DailyHomeFooterProps) {
  const theme = useTheme();
  const platedSkin = isPlated(theme.skin) ? theme.skin : undefined;
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();

  const [isMetricHistoryVisible, setIsMetricHistoryVisible] = useState(false);

  const steps = useDailySteps(date);
  const { burned: burnedSoFar } = useCircadianBurn(tdee ?? 0);

  const energyBalance =
    consumedKcal === null || tdee === null
      ? null
      : computeEnergyBalance({
          burnedKcal: Math.round(burnedSoFar),
          consumedKcal,
        });

  const cells = buildDailyStatCells({ energyBalance, includeEaten: !cardShowsEaten, steps });

  const toneColor: Record<StatTone, string> = {
    neutral: theme.colors.text.primary,
    good: theme.colors.status.success,
    caution: theme.colors.status.warning,
  };

  const items: StatStripItem[] = cells.map((cell): StatStripItem => {
    const label = t(cell.labelKey);
    const value = cell.showsUnit ? formatEnergy(cell.value) : formatInteger(cell.value);

    const isSteps = cell.key === 'steps';
    const plateTone: ToneName =
      cell.key === 'balance'
        ? ({ neutral: 'paper', good: 'primary', caution: 'orange' } as const)[cell.tone]
        : ({ steps: 'cyan', burned: 'yellow', eaten: 'lilac' } as const)[cell.key];

    const cellProps: StatStripCell = {
      key: cell.key,
      value,
      unit: cell.showsUnit ? unitLabel : undefined,
      label,
      valueColor: toneColor[cell.tone],
      plateTone,
      accessibilityLabel: isSteps ? `${label}: ${value}` : undefined,
    };

    if (!isSteps) {
      return cellProps;
    }

    return {
      ...cellProps,
      icon: (
        <MaterialIcons
          color={platedSkin?.tones[plateTone].ink ?? theme.colors.accent.primary}
          name="directions-walk"
          size={13}
          style={{ marginRight: 3 }}
        />
      ),
      onPress: () => setIsMetricHistoryVisible(true),
    };
  });

  return (
    <>
      <StatStrip
        boxed
        className="mt-3"
        items={items}
        platedSkin={platedSkin}
        palette={{
          background: theme.colors.background.card,
          border: theme.colors.border.light,
          label: theme.colors.text.tertiary,
          unit: theme.colors.text.tertiary,
        }}
      />

      <UserMetricDataModal
        visible={isMetricHistoryVisible}
        onClose={() => setIsMetricHistoryVisible(false)}
        metricType="daily_steps"
      />
    </>
  );
}
