import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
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

type WeightOutlookNotesProps = {
  framed?: boolean;
  showForecast?: boolean;
};

export function WeightOutlookNotes({
  framed = false,
  showForecast = false,
}: WeightOutlookNotesProps) {
  const { t, i18n } = useTranslation();
  const { units } = useSettings();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { jump, forecast } = useWeightOutlook();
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

  const content = (
    <View className={framed ? 'gap-2 p-4' : 'mt-3 gap-2'}>
      {notes.map((note) => (
        <Text key={note} className="text-sm text-text-secondary">
          {note}
        </Text>
      ))}
    </View>
  );

  return framed ? (
    <View className="mb-6 px-4">
      <GenericCard variant="raised">{content}</GenericCard>
    </View>
  ) : (
    content
  );
}
