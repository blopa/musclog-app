import { Info } from 'lucide-react-native';
import { ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';

import { GenericCard } from './GenericCard';
import { IngredientListModal, MealIngredient } from './IngredientListModal';

export type { MealIngredient };

export type MealNutritionHighlightCardProps = {
  header?: ReactNode;
  caption?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  intuitiveMode?: boolean;
  showIngredientsInfo?: boolean;
  ingredients?: MealIngredient[];
  signed?: boolean;
};

const SIGNED_NUMBERS: Intl.NumberFormatOptions = { signDisplay: 'exceptZero' };

export function MealNutritionHighlightCard({
  header,
  caption,
  calories,
  protein,
  carbs,
  fat,
  fiber,
  intuitiveMode = false,
  showIngredientsInfo = false,
  ingredients,
  signed = false,
}: MealNutritionHighlightCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const featureInk = useSkinInk('feature');
  const primaryInk = useSkinInk('primary');
  const highlightInk = useSkinInk('highlight');
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const { width: windowWidth } = useWindowDimensions();
  const [ingredientsModalVisible, setIngredientsModalVisible] = useState(false);

  const narrow = windowWidth < 380;
  const numberOptions = signed ? SIGNED_NUMBERS : undefined;

  const showInfoButton = showIngredientsInfo && ingredients && ingredients.length > 0;

  let statsMarginTop = '';
  if (header && !caption) {
    statsMarginTop = 'mt-6';
  } else if (caption) {
    statsMarginTop = 'mt-3';
  }

  return (
    <>
      <GenericCard variant="flat">
        <View className="relative">
          {showInfoButton ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.a11y.moreInfo')}
              onPress={() => setIngredientsModalVisible(true)}
              hitSlop={8}
              className="absolute right-3 top-3 z-20 active:opacity-60"
            >
              <Info size={16} color={theme.colors.accent.primary} />
            </Pressable>
          ) : null}

          <View className="px-4 py-4">
            {header}

            {caption ? (
              <Text
                className={`text-sm ${header ? 'mt-4' : ''} mb-2`}
                style={{ color: theme.colors.text.secondary }}
              >
                {caption}
              </Text>
            ) : null}

            <View className={`flex-row gap-2 ${statsMarginTop}`}>
              <SkinBox
                nested
                className="flex-1 flex-col items-center rounded-control p-2"
                style={{
                  backgroundColor: theme.colors.background.ink5,
                  alignItems: 'center',
                }}
              >
                <Text
                  className="mb-1 text-xs font-medium"
                  style={{ color: theme.colors.text.secondary }}
                >
                  {t('food.calories')}
                </Text>
                <Text
                  className="text-lg font-semibold"
                  style={[
                    { color: theme.colors.text.primary },
                    intuitiveMode ? blurFilter(4) : undefined,
                  ]}
                >
                  {intuitiveMode
                    ? '0'
                    : formatRoundedDecimal(toDisplay(calories), 0, numberOptions)}
                </Text>
                <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
                  {unitLabel}
                </Text>
              </SkinBox>

              <SkinBox
                tone="feature"
                nested
                className="flex-1 flex-col items-center rounded-control p-2"
                style={{
                  backgroundColor: theme.colors.background.ink5,
                  alignItems: 'center',
                }}
              >
                <Text
                  className="mb-1 text-xs font-medium"
                  style={{ color: featureInk ?? theme.colors.text.secondary }}
                >
                  {narrow ? t('food.macros.proteinShort') : t('food.macros.protein')}
                </Text>
                <Text
                  className="text-lg font-semibold"
                  style={[
                    { color: featureInk ?? theme.colors.accent.primary },
                    intuitiveMode ? blurFilter(4) : undefined,
                  ]}
                >
                  {intuitiveMode ? '0' : formatRoundedDecimal(protein, 1, numberOptions)}
                </Text>
                <Text
                  className="text-xs"
                  style={{ color: featureInk ?? theme.colors.text.secondary }}
                >
                  {t('common.units.g')}
                </Text>
              </SkinBox>

              <SkinBox
                tone="primary"
                nested
                className="flex-1 flex-col items-center rounded-control p-2"
                style={{
                  backgroundColor: theme.colors.background.ink5,
                  alignItems: 'center',
                }}
              >
                <Text
                  className="mb-1 text-xs font-medium"
                  style={{ color: primaryInk ?? theme.colors.text.secondary }}
                >
                  {narrow ? t('food.macros.carbsShort') : t('food.macros.carbs')}
                </Text>
                <Text
                  className="text-lg font-semibold"
                  style={[
                    { color: primaryInk ?? theme.colors.status.info },
                    intuitiveMode ? blurFilter(4) : undefined,
                  ]}
                >
                  {intuitiveMode ? '0' : formatRoundedDecimal(carbs, 1, numberOptions)}
                </Text>
                <Text
                  className="text-xs"
                  style={{ color: primaryInk ?? theme.colors.text.secondary }}
                >
                  {t('common.units.g')}
                </Text>
              </SkinBox>

              <SkinBox
                tone="highlight"
                nested
                className="flex-1 flex-col items-center rounded-control p-2"
                style={{
                  backgroundColor: theme.colors.background.ink5,
                  alignItems: 'center',
                }}
              >
                <Text
                  className="mb-1 text-xs font-medium"
                  style={{ color: highlightInk ?? theme.colors.text.secondary }}
                >
                  {narrow ? t('food.macros.fatShort') : t('food.macros.fat')}
                </Text>
                <Text
                  className="text-lg font-semibold"
                  style={[
                    { color: highlightInk ?? theme.colors.status.amber },
                    intuitiveMode ? blurFilter(4) : undefined,
                  ]}
                >
                  {intuitiveMode ? '0' : formatRoundedDecimal(fat, 1, numberOptions)}
                </Text>
                <Text
                  className="text-xs"
                  style={{ color: highlightInk ?? theme.colors.text.secondary }}
                >
                  {t('common.units.g')}
                </Text>
              </SkinBox>
            </View>

            {fiber != null && fiber > 0.05 ? (
              <Text
                className="mt-3 text-center text-xs"
                style={[
                  { color: theme.colors.text.secondary },
                  intuitiveMode ? blurFilter(4) : undefined,
                ]}
              >
                {t('food.macroValueFormat', {
                  value: intuitiveMode ? '0' : formatRoundedDecimal(fiber, 1, numberOptions),
                  unit: t('common.units.g'),
                  label: t('food.macros.fiber'),
                })}
              </Text>
            ) : null}
          </View>
        </View>
      </GenericCard>

      {showInfoButton ? (
        <IngredientListModal
          visible={ingredientsModalVisible}
          onClose={() => setIngredientsModalVisible(false)}
          ingredients={ingredients ?? []}
          intuitiveMode={intuitiveMode}
        />
      ) : null}
    </>
  );
}
