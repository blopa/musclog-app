import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { TextButton } from '@/components/theme/TextButton';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useKeyedState } from '@/hooks/useKeyedState';
import {
  getDecimalSeparator,
  parseStrictLocalizedNumber,
  sanitizeLocalizedDecimalInput,
} from '@/utils/localizedDecimalInput';

import {
  type MealReviewFood,
  MealReviewFoodRow,
  SOURCE_LABELS,
  useReviewDetails,
} from './MealReviewFoodList';

export type MealReviewDish = MealReviewFood & {
  positions: number[];
  canChange: boolean;
  ingredients: MealReviewFood[];
};

type MealReviewDishListProps = {
  dishes: MealReviewDish[];
  onChange: (positions: number[]) => void;
  onGrams: (positions: number[], grams: number) => void;
  intuitiveMode: boolean;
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
  onGrams,
  intuitiveMode,
  disabled,
}: MealReviewDishListProps) {
  const { t } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const joinDetails = useReviewDetails();

  return (
    <View className="gap-3">
      {dishes.map((dish) => (
        <SkinBox
          nested
          key={dish.positions[0]}
          className="gap-2 rounded-control bg-bg-tint px-3 py-3"
        >
          <View className="flex-row flex-wrap items-center gap-x-3">
            <View className="min-w-0 grow basis-[160px]">
              <Text className="text-base font-semibold text-text-primary">{dish.name}</Text>
              <Text className="text-xs text-text-secondary">
                {joinDetails([
                  ...(intuitiveMode ? [] : [formatEnergyWithUnit(dish.kcal)]),
                  ...(dish.source ? [t(SOURCE_LABELS[dish.source].labelKey)] : []),
                ])}
              </Text>
            </View>
            {dish.canChange ? (
              <View className="ml-auto shrink-0">
                <TextButton
                  label={t('food.estimateReview.change')}
                  accessibilityLabel={t('food.estimateReview.changeFood', { name: dish.name })}
                  disabled={disabled}
                  onPress={() => onChange(dish.positions)}
                />
              </View>
            ) : null}
          </View>
          <DishAmount
            grams={dish.grams}
            disabled={disabled}
            accessibilityLabel={t('food.estimateReview.amountOf', { name: dish.name })}
            onGrams={(grams) => onGrams(dish.positions, grams)}
          />
          {dish.ingredients.length > 1 ? (
            <View className="gap-1 border-t border-border-light pt-2">
              {dish.ingredients.map((ingredient, index) => (
                <MealReviewFoodRow
                  key={`${ingredient.name}-${index}`}
                  food={ingredient}
                  intuitiveMode={intuitiveMode}
                  disabled={disabled}
                  onChange={() => onChange([dish.positions[index]])}
                />
              ))}
            </View>
          ) : null}
        </SkinBox>
      ))}
    </View>
  );
}
