import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { StatStrip, type StatStripItem } from 'platework/src/components/StatStrip';
import type { ToneName } from 'platework/src/theme/skin';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CircadianScienceModal } from '@/components/modals/CircadianScienceModal';
import { UserMetricDataModal } from '@/components/modals/dataLogModals';
import { useCircadianBurn } from '@/hooks/useCircadianBurn';
import { useDailySteps } from '@/hooks/useDailySteps';
import { useDayStartMinutes } from '@/hooks/useDayStartMinutes';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { circadianBurnedSinceKcal } from '@/utils/circadianBurn';
import { computeEnergyBalance } from '@/utils/energyBalance';

import { buildDailyStatCells, type StatTone } from './dailyHomeStats';

type DailyHomeFooterProps = {
  date: Date;
  tdee: number | null;
  consumedKcal: null | number;
  cardShowsEaten: boolean;
};

function StepsIcon({ color, size }: { color: string; size: number }) {
  return <MaterialIcons color={color} name="directions-walk" size={size} />;
}

function InfoIcon({ color, size }: { color: string; size: number }) {
  return <MaterialIcons color={color} name="info-outline" size={size} />;
}

export function DailyHomeFooter({
  cardShowsEaten,
  consumedKcal,
  date,
  tdee,
}: DailyHomeFooterProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();

  const [isMetricHistoryVisible, setIsMetricHistoryVisible] = useState(false);
  const [isBurnScienceVisible, setIsBurnScienceVisible] = useState(false);

  const steps = useDailySteps(date);
  const { minutesSinceMidnight } = useCircadianBurn(tdee ?? 0);
  const dayStartMinutes = useDayStartMinutes();
  const burnedSoFar = circadianBurnedSinceKcal(tdee ?? 0, minutesSinceMidnight, dayStartMinutes);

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

  const items = cells.map((cell): StatStripItem => {
    const label = t(cell.labelKey);
    const value = cell.showsUnit ? formatEnergy(cell.value) : formatInteger(cell.value);

    const isSteps = cell.key === 'steps';
    const isBurned = cell.key === 'burned';
    const plateTone: ToneName =
      cell.key === 'balance'
        ? ({ neutral: 'paper', good: 'primary', caution: 'orange' } as const)[cell.tone]
        : ({ steps: 'cyan', burned: 'yellow', eaten: 'lilac' } as const)[cell.key];

    return {
      key: cell.key,
      value,
      unit: cell.showsUnit ? unitLabel : undefined,
      label,
      valueColor: toneColor[cell.tone],
      plateTone,
      ...(isSteps
        ? {
            icon: { Glyph: StepsIcon, color: theme.colors.accent.primary },
            onPress: () => setIsMetricHistoryVisible(true),
            accessibilityLabel: `${label}: ${value}`,
          }
        : {}),
      ...(isBurned
        ? {
            icon: { Glyph: InfoIcon, color: theme.colors.text.secondary },
            onPress: () => setIsBurnScienceVisible(true),
            accessibilityLabel: `${label}: ${value} ${unitLabel}. ${t('home.dailyStats.burnedHint')}`,
          }
        : {}),
    };
  });

  return (
    <>
      <StatStrip className="mt-3" items={items} />

      <UserMetricDataModal
        visible={isMetricHistoryVisible}
        onClose={() => setIsMetricHistoryVisible(false)}
        metricType="daily_steps"
      />

      {tdee === null ? null : (
        // eslint-disable-next-line local/no-sibling-modals -- both sheets open only from a tap on the strip, so never together
        <CircadianScienceModal
          visible={isBurnScienceVisible}
          onClose={() => setIsBurnScienceVisible(false)}
          tdee={tdee}
        />
      )}
    </>
  );
}
