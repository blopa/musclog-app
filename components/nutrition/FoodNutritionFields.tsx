import {
  BarChart,
  ChevronDown,
  Cookie,
  Droplet,
  Dumbbell,
  FlaskConical,
  Leaf,
} from 'lucide-react-native';
import { BigNumberInput } from 'platework/src/components/BigNumberInput';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import {
  getDecimalSeparator,
  sanitizeLocalizedDecimalInput,
} from 'platework/src/utils/localizedDecimalInput';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { foodMicronutrientRows } from '@/components/nutrition/foodMicronutrientRows';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { type FoodEditFields, MICRO_FIELD_DECIMALS } from '@/utils/foodEditForm';
import type { FoodFormSetter } from '@/utils/foodFormFields';

type NumericField = 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber';

type FoodNutritionFieldsProps = {
  form: FoodEditFields;
  setField: FoodFormSetter;
};

export function FoodNutritionFields({ form, setField }: FoodNutritionFieldsProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { includeFiberInCarbs } = useSettings();
  const { unitLabel } = useEnergyUnit();
  const [microOpen, setMicroOpen] = useState(false);
  const decimalSeparator = getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language);
  const micronutrientRows = useMemo(() => foodMicronutrientRows(t), [t]);

  const handleNumericChange = (value: string, field: NumericField) => {
    setField(field, sanitizeLocalizedDecimalInput(value, decimalSeparator, 2));
  };

  const handleMicronutrientChange = (
    key: keyof FoodEditFields['micronutrients'],
    value: string
  ) => {
    setField('micronutrients', (previous) => ({
      ...previous,
      [key]: sanitizeLocalizedDecimalInput(value, decimalSeparator, MICRO_FIELD_DECIMALS),
    }));
  };

  return (
    <>
      <View className="flex-row items-center gap-2">
        <BarChart size={theme.iconSize.lg} color={theme.colors.accent.primary} />
        <Text className="text-xl font-bold text-text-primary">
          {t('food.newCustomFood.macronutrients')}
        </Text>
      </View>

      <Text className="text-sm text-text-secondary">
        {includeFiberInCarbs
          ? t('food.newCustomFood.carbsHintTotal')
          : t('food.newCustomFood.carbsHintNet')}
      </Text>

      <BigNumberInput
        label={t('food.newCustomFood.calories')}
        value={form.calories}
        onChange={(value) => handleNumericChange(value, 'calories')}
        allowDecimals
        topRightElement={
          <View
            className="rounded-full px-2"
            style={{
              paddingVertical: theme.spacing.padding.xsHalf,
              backgroundColor: theme.colors.tint.primary10,
            }}
          >
            <Text className="text-xs font-medium text-accent-primary">{unitLabel}</Text>
          </View>
        }
        variant="default"
        size="full"
      />

      <View className="flex-row flex-wrap gap-4">
        <BigNumberInput
          label={t('food.newCustomFood.protein')}
          value={form.protein}
          onChange={(value) => handleNumericChange(value, 'protein')}
          allowDecimals
          topRightElement={
            <Dumbbell size={theme.iconSize.sm} color={theme.colors.status.brandBright} />
          }
          variant="success"
          size="half"
        />
        <BigNumberInput
          label={
            includeFiberInCarbs
              ? t('food.newCustomFood.carbsTotal')
              : t('food.newCustomFood.carbsNet')
          }
          value={form.carbs}
          onChange={(value) => handleNumericChange(value, 'carbs')}
          allowDecimals
          topRightElement={<Cookie size={theme.iconSize.sm} color={theme.colors.status.amber} />}
          variant="warning"
          size="half"
        />
        <BigNumberInput
          label={t('food.newCustomFood.fat')}
          value={form.fat}
          onChange={(value) => handleNumericChange(value, 'fat')}
          allowDecimals
          topRightElement={
            <Droplet size={theme.iconSize.sm} color={theme.colors.status.errorLight} />
          }
          variant="error"
          size="half"
        />
        <BigNumberInput
          label={t('food.newCustomFood.fiber')}
          value={form.fiber}
          onChange={(value) => handleNumericChange(value, 'fiber')}
          allowDecimals
          topRightElement={
            <Leaf size={theme.iconSize.sm} color={theme.colors.status.purpleLight} />
          }
          variant="accent"
          size="half"
        />
      </View>

      <View>
        <Pressable
          className="flex-row items-center justify-between py-4"
          accessibilityRole="button"
          accessibilityState={{ expanded: microOpen }}
          onPress={() => setMicroOpen(!microOpen)}
        >
          <View className="flex-row items-center gap-2">
            <FlaskConical size={theme.iconSize.lg} color={theme.colors.accent.primary} />
            <Text className="text-xl font-bold text-text-primary">
              {t('food.newCustomFood.micronutrients')}
            </Text>
          </View>
          <ChevronIndicator
            icon={ChevronDown}
            size={theme.iconSize.lg}
            color={theme.colors.text.tertiary}
            style={{
              transform: [{ rotate: microOpen ? '180deg' : '0deg' }],
            }}
          />
        </Pressable>

        {microOpen ? (
          <View className="flex-row flex-wrap gap-4">
            {micronutrientRows.map((nutrient) => (
              <BigNumberInput
                key={nutrient.key}
                label={nutrient.label}
                value={form.micronutrients[nutrient.key]}
                onChange={(value: string) => handleMicronutrientChange(nutrient.key, value)}
                allowDecimals
                topRightElement={
                  <nutrient.icon size={theme.iconSize.sm} color={nutrient.iconColor(theme)} />
                }
                variant={nutrient.variant}
                size="half"
              />
            ))}
          </View>
        ) : null}
      </View>
    </>
  );
}
