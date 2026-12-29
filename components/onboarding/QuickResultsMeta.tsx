import { ListRow } from 'platework/src/components/ListRow';
import { TextButton } from 'platework/src/components/TextButton';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { healthPlatformKey } from '@/components/onboarding/HealthPrefillCard';
import type { Units } from '@/constants/settings';
import type { Gender } from '@/database/models/User';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatLocalCalendarMonthDayShortIntl } from '@/utils/calendarDate';
import type { QuickHealthSource } from '@/utils/quickBodyForm';
import { cmToDisplay, kgToDisplay } from '@/utils/unitConversion';
import { getHeightUnit, getWeightUnit } from '@/utils/units';

const SOURCE_COPY = {
  apple: 'nutritionGoals.results.healthSourceApple',
  android: 'nutritionGoals.results.healthSourceAndroid',
} as const;

type QuickResultsMetaProps = {
  units: Units;
  healthSource?: QuickHealthSource;
  gender?: Gender;
  isUpdatingGender: boolean;
  onEditBodyStats: () => void;
  onChangeGender: (gender: Gender) => Promise<void>;
};

export function QuickResultsMeta({
  units,
  healthSource,
  gender,
  isUpdatingGender,
  onEditBodyStats,
  onChangeGender,
}: QuickResultsMetaProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const [sheetVisible, setSheetVisible] = useState(false);

  if (!healthSource && gender) {
    return null;
  }

  const localeTag = i18n.resolvedLanguage ?? i18n.language;
  const weightUnit = getWeightUnit(units);
  const heightUnit = getHeightUnit(units);
  const healthSummary = healthSource
    ? t(SOURCE_COPY[healthPlatformKey()], {
        weight: `${formatRoundedDecimal(kgToDisplay(healthSource.weightKg, units), 1)} ${weightUnit}`,
        height: `${formatRoundedDecimal(cmToDisplay(healthSource.heightCm, units), 1)} ${heightUnit}`,
        date: formatLocalCalendarMonthDayShortIntl(healthSource.weightMeasuredAtMs, localeTag),
      })
    : null;

  const genderOptions: { value: Gender; label: string }[] = [
    { value: 'male', label: t('onboarding.quickPreferences.male') },
    { value: 'female', label: t('onboarding.quickPreferences.female') },
    { value: 'other', label: t('onboarding.quickPreferences.other') },
  ];

  return (
    <View className="mb-4 w-full gap-2 px-1">
      {healthSummary ? (
        <View
          className="flex-row flex-wrap items-center justify-between gap-2 rounded-control px-3 py-2"
          style={{ backgroundColor: theme.colors.background.cardElevated }}
        >
          <Text
            testID="results-health-source"
            className="min-w-0 flex-1"
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.xs }}
          >
            {healthSummary}
          </Text>
          <TextButton
            label={t('common.edit')}
            testID="results-edit-body-stats"
            onPress={onEditBodyStats}
          />
        </View>
      ) : null}

      {gender === undefined ? (
        <View
          className="flex-row flex-wrap items-center justify-between gap-2 rounded-control px-3 py-2"
          style={{ backgroundColor: theme.colors.background.cardElevated }}
        >
          <Text
            testID="results-assumed-gender"
            className="min-w-0 flex-1"
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.xs }}
          >
            {t('nutritionGoals.results.calculatedAsGender', {
              gender: t('onboarding.quickPreferences.other'),
            })}
          </Text>
          <TextButton
            label={t('nutritionGoals.results.changeGender')}
            testID="results-change-gender"
            disabled={isUpdatingGender}
            onPress={() => setSheetVisible(true)}
          />
        </View>
      ) : null}

      <BottomPopUp
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title={t('onboarding.quickPreferences.gender')}
      >
        <View className="gap-2 pb-2">
          {genderOptions.map((option) => (
            <ListRow
              key={option.value}
              title={option.label}
              selected={(gender ?? 'other') === option.value}
              onPress={async () => {
                setSheetVisible(false);
                await onChangeGender(option.value);
              }}
            />
          ))}
        </View>
      </BottomPopUp>
    </View>
  );
}
