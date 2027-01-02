import type { TFunction } from 'i18next';
import { LucideScale, Utensils } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodLogDateTime } from '@/components/nutrition/FoodLogDateTime';
import { getMealTypeLabel } from '@/components/nutrition/mealTypeOptions';
import { PlatedFoodLogSummary } from '@/components/nutrition/PlatedFoodLogSummary';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import i18n from '@/lang/lang';
import {
  formatTimeInTimezone,
  formatUtcNormalizedDayIntl,
  MS_PER_SOLAR_DAY,
  utcDayKeyFromLocalDate,
} from '@/utils/calendarDate';
import { foodDayKey, foodToday } from '@/utils/foodDay';
import { formatDisplayGrams } from '@/utils/formatDisplayWeight';
import type { MealType } from '@/utils/mealTypes';
import { getMassUnitLabel } from '@/utils/unitConversion';

type FoodLogSummaryCardProps = {
  name: string;
  grams: number;
  log: { date: number; timezone?: string | null; type: MealType };
};

function formatLogDateTime(
  logDate: number,
  timezone: string | null | undefined,
  localeTag: string,
  t: TFunction
): string {
  const timeStr = formatTimeInTimezone(logDate, timezone, localeTag);

  const logDayKey = foodDayKey(logDate, timezone);
  const todayKey = utcDayKeyFromLocalDate(foodToday());
  const yesterdayKey = todayKey - MS_PER_SOLAR_DAY;

  if (logDayKey === todayKey) {
    return `${t('food.header.today')}, ${timeStr}`;
  }

  if (logDayKey === yesterdayKey) {
    return `${t('common.yesterday')}, ${timeStr}`;
  }

  return `${formatUtcNormalizedDayIntl(logDayKey, localeTag)}, ${timeStr}`;
}

export function FoodLogSummaryCard({ name, grams, log }: FoodLogSummaryCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { units } = useSettings();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const dateTimeLabel = formatLogDateTime(log.date, log.timezone, locale, t);
  const mealTypeLabel = getMealTypeLabel(log.type, t);
  const amount = grams > 0 ? formatDisplayGrams(locale, units, grams) : '—';
  const unit = getMassUnitLabel(units);

  if (isPlated(theme.skin)) {
    return (
      <PlatedFoodLogSummary
        name={name}
        mealType={mealTypeLabel}
        portion={`${amount} ${unit}`}
        dateTime={dateTimeLabel}
      />
    );
  }

  return (
    <GenericCard variant="raised">
      <View className="p-5">
        <Text className="mb-2 text-xl font-semibold text-text-primary">{name}</Text>

        <FoodLogDateTime dateTime={dateTimeLabel} />

        <View className="mt-4 flex-row gap-4">
          <View className="flex-1">
            <Text className="mb-1 text-xs font-medium text-text-secondary">
              {t('food.logDetails.mealType')}
            </Text>
            <View className="flex-row items-center gap-2">
              <Utensils size={theme.iconSize.md} color={theme.colors.text.primary} />
              <Text className="text-xl font-bold text-text-primary">{mealTypeLabel}</Text>
            </View>
          </View>

          <View
            className="w-px self-stretch"
            style={{ backgroundColor: theme.colors.border.light }}
          />

          <View className="flex-1">
            <Text className="mb-1 text-xs font-medium text-text-secondary">
              {t('food.foodDetails.portionSize')}
            </Text>
            <View className="flex-row items-baseline gap-1">
              <LucideScale size={theme.iconSize.md} color={theme.colors.text.primary} />
              <Text className="text-xl font-bold text-text-primary">{amount}</Text>
              <Text className="text-sm text-text-secondary">{unit}</Text>
            </View>
          </View>
        </View>
      </View>
    </GenericCard>
  );
}
