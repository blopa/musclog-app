import { NumericTextField } from 'platework/src/components/NumericTextField';
import { TextButton } from 'platework/src/components/TextButton';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import {
  getDecimalSeparator,
  parseStrictLocalizedNumber,
  sanitizeLocalizedDecimalInput,
} from 'platework/src/utils/localizedDecimalInput';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { IngredientReviewCard } from '@/components/nutrition/IngredientReviewCard';
import { IngredientReviewList } from '@/components/nutrition/IngredientReviewList';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useIntakeMask } from '@/hooks/useIntakeMask';

import {
  type MealReviewFood,
  SOURCE_LABELS,
  useReviewDetails,
  useReviewItems,
} from './MealReviewFoodList';

export type MealReviewDish = MealReviewFood & {
  positions: number[];
  canChange: boolean;
  ingredients: MealReviewFood[];
};

type MealReviewDishListProps = {
  dishes: MealReviewDish[];
  onChange: (positions: number[]) => void;
  onEdit: (position: number) => void;
  onGrams: (positions: number[], grams: number) => void;
  disabled: boolean;
};

const MAX_DISH_GRAMS = 9999;
const AMOUNT_WIDTH = 96;

type DishAmountProps = {
  grams: number;
  accessibilityLabel: string;
  disabled: boolean;
  onGrams: (grams: number) => void;
};

function DishAmount({ grams, accessibilityLabel, disabled, onGrams }: DishAmountProps) {
  const { i18n } = useTranslation();
  const { toDisplay, fromDisplay, unitLabel, fractionDigits } = useFoodMass();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const separator = getDecimalSeparator(locale);
  const shown = new Intl.NumberFormat(locale, {
    useGrouping: false,
    maximumFractionDigits: fractionDigits,
  }).format(toDisplay(grams));

  const typedGrams = (text: string) => {
    const value = parseStrictLocalizedNumber(text, separator);

    return value !== null && value > 0 ? Math.min(fromDisplay(value), MAX_DISH_GRAMS) : null;
  };

  // What was typed stays on screen while it still says the amount the dish has.
  const [text, setText] = useKeyedState<string>(
    (previous) => {
      const typed = previous === undefined ? null : typedGrams(previous.value);

      return previous !== undefined && typed !== null && Math.abs(typed - grams) < 1e-6
        ? previous.value
        : shown;
    },
    [grams, locale, fractionDigits]
  );

  return (
    <View className="flex-row items-center gap-2">
      <NumericTextField
        size="cell"
        width={AMOUNT_WIDTH}
        value={text}
        editable={!disabled}
        invalid={typedGrams(text) === null}
        accessibilityLabel={accessibilityLabel}
        onBlur={() => {
          if (typedGrams(text) === null) {
            setText(shown);
          }
        }}
        onChangeText={(raw) => {
          const next = sanitizeLocalizedDecimalInput(raw, separator, fractionDigits);
          setText(next);
          const typed = typedGrams(next);
          if (typed !== null) {
            onGrams(typed);
          }
        }}
      />
      <Text className="text-sm font-semibold text-text-secondary">{unitLabel}</Text>
    </View>
  );
}

export function MealReviewDishList({
  dishes,
  onChange,
  onEdit,
  onGrams,
  disabled,
}: MealReviewDishListProps) {
  const { t } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const joinDetails = useReviewDetails();
  const intake = useIntakeMask();
  const toItems = useReviewItems();

  return (
    <View className="gap-3">
      {dishes.map((dish) => {
        const hasSeveralFoods = dish.ingredients.length > 1;

        return (
          <IngredientReviewCard
            key={dish.positions[0]}
            title={hasSeveralFoods ? dish.name : undefined}
            subtitle={
              hasSeveralFoods
                ? joinDetails([
                    ...(intake.isHidden ? [] : [formatEnergyWithUnit(dish.kcal)]),
                    ...(dish.source ? [t(SOURCE_LABELS[dish.source].labelKey)] : []),
                  ])
                : undefined
            }
            trailing={
              hasSeveralFoods && dish.canChange ? (
                <TextButton
                  label={t('food.estimateReview.change')}
                  accessibilityLabel={t('food.estimateReview.changeFood', { name: dish.name })}
                  disabled={disabled}
                  onPress={() => onChange(dish.positions)}
                />
              ) : undefined
            }
          >
            {hasSeveralFoods ? (
              <View className="py-2">
                <DishAmount
                  grams={dish.grams}
                  disabled={disabled}
                  accessibilityLabel={t('food.estimateReview.amountOf', { name: dish.name })}
                  onGrams={(grams) => onGrams(dish.positions, grams)}
                />
              </View>
            ) : null}
            <IngredientReviewList
              disabled={disabled}
              items={toItems(
                dish.ingredients,
                (index) => onEdit(dish.positions[index]),
                dish.positions
              )}
            />
          </IngredientReviewCard>
        );
      })}
    </View>
  );
}
