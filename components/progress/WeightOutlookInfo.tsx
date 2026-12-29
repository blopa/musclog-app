import { Info } from 'lucide-react-native';
import { MenuButton } from 'platework/src/components/MenuButton';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useWeightOutlook } from '@/hooks/useWeightOutlook';
import {
  formatUtcNormalizedDayIntl,
  formatUtcNormalizedDayWithYearIntl,
} from '@/utils/calendarDate';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import type { WeightForecast } from '@/utils/weightOutlook';

const FORECAST_KEYS: Record<WeightForecast['status'], string> = {
  onPace: 'progress.weightOutlook.onPace',
  notMoving: 'progress.weightOutlook.notMoving',
  reached: 'progress.weightOutlook.reached',
};

type WeightOutlookInfoProps = {
  color?: string;
  showForecast?: boolean;
};

export function WeightOutlookInfo({ color, showForecast = false }: WeightOutlookInfoProps) {
  const { t, i18n } = useTranslation();
  const { units } = useSettings();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { jump, forecast } = useWeightOutlook({ showForecast });
  const [isOpen, setIsOpen] = useState(false);
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const withUnit = (kg: number) =>
    `${formatRoundedDecimal(kgToDisplay(kg, units), 1)} ${getWeightUnit(units)}`;

  const notes = [
    jump
      ? t(jump.changeKg > 0 ? 'progress.weightOutlook.jumpUp' : 'progress.weightOutlook.jumpDown', {
          change: withUnit(Math.abs(jump.changeKg)),
          date: formatUtcNormalizedDayIntl(jump.sinceDayKey, locale),
        })
      : null,
    showForecast && forecast
      ? t(FORECAST_KEYS[forecast.status], {
          weight: withUnit(forecast.targetKg),
          date:
            forecast.status === 'onPace'
              ? formatUtcNormalizedDayWithYearIntl(forecast.dayKey, locale)
              : '',
        })
      : null,
  ].filter((note) => note !== null);

  if (notes.length === 0) {
    return null;
  }

  return (
    <>
      <MenuButton
        accessibilityLabel={t('common.a11y.moreInfo')}
        icon={Info}
        size="sm"
        color={color}
        onPress={() => setIsOpen(true)}
      />
      <BottomPopUp
        visible={isOpen}
        onClose={() => setIsOpen(false)}
        title={t('progress.weightTrend.title')}
      >
        <View className="gap-3 p-6">
          {notes.map((note) => (
            <Text key={note} className="text-sm text-text-secondary">
              {note}
            </Text>
          ))}
        </View>
      </BottomPopUp>
    </>
  );
}
