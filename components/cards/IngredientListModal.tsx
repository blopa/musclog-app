import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { CenteredModal } from '@/components/modals/CenteredModal';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTheme } from '@/hooks/useTheme';

export type MealIngredient = {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  grams: number;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  ingredients: MealIngredient[];
};

export function IngredientListModal({ visible, onClose, ingredients }: Props) {
  const { t } = useTranslation();
  const intake = useIntakeMask();
  const theme = useTheme();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { formatMass } = useFoodMass();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const { height: windowHeight } = useWindowDimensions();
  const maxHeight = Math.min(360, Math.round(windowHeight * 0.5));

  return (
    <CenteredModal
      visible={visible}
      onClose={onClose}
      title={t('food.quickTrackMeal.ingredients')}
      subtitle={t('food.quickTrackMeal.ingredientsCount', { count: ingredients.length })}
    >
      <ScrollView
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator
        style={{ maxHeight, flexGrow: 0 }}
        contentContainerStyle={{ gap: 8, flexGrow: 0 }}
      >
        {ingredients.map((ingredient, index) => (
          <SkinBox
            key={`${ingredient.name}-${index}`}
            className="flex-row items-center justify-between rounded-control px-3 py-2.5"
            style={{ backgroundColor: theme.colors.background.tint }}
          >
            <View className="flex-1 pr-3">
              <Text
                className="text-sm font-semibold"
                style={{ color: theme.colors.text.primary }}
                numberOfLines={1}
              >
                {ingredient.name}
              </Text>
              <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
                {formatMass(ingredient.grams)}
              </Text>
            </View>
            <View className="flex-row items-center gap-3">
              <View className="items-end">
                <Text
                  className="text-xs font-semibold"
                  style={[{ color: theme.colors.accent.primary }, intake.blur]}
                >
                  {t('food.macroValueFormat', {
                    value: intake.mask(formatRoundedDecimal(ingredient.protein, 2)),
                    unit: t('common.units.g'),
                    label: t('food.macros.proteinShort'),
                  })}
                </Text>
                <Text
                  className="text-xs font-semibold"
                  style={[{ color: theme.colors.status.info }, intake.blur]}
                >
                  {t('food.macroValueFormat', {
                    value: intake.mask(formatRoundedDecimal(ingredient.carbs, 2)),
                    unit: t('common.units.g'),
                    label: t('food.macros.carbsShort'),
                  })}
                </Text>
              </View>
              <View className="items-end">
                <Text
                  className="text-xs font-semibold"
                  style={[{ color: theme.colors.status.amber }, intake.blur]}
                >
                  {t('food.macroValueFormat', {
                    value: intake.mask(formatRoundedDecimal(ingredient.fat, 2)),
                    unit: t('common.units.g'),
                    label: t('food.macros.fatShort'),
                  })}
                </Text>
                <Text
                  className="text-xs font-medium"
                  style={[{ color: theme.colors.text.secondary }, intake.blur]}
                >
                  {`${intake.mask(formatRoundedDecimal(toDisplay(ingredient.kcal), 2))} ${unitLabel}`}
                </Text>
              </View>
            </View>
          </SkinBox>
        ))}
      </ScrollView>
    </CenteredModal>
  );
}
