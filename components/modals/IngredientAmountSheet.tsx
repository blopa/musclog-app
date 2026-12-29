import { Check } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { RecipeAmountInput } from '@/components/nutrition/RecipeAmountInput';
import { useTheme } from '@/hooks/useTheme';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';
import { rescaleIngredient } from '@/utils/ingredientScale';
import type { Ingredient } from '@/utils/mealIngredients';

type IngredientAmountSheetProps = {
  ingredient: Ingredient | null;
  onClose: () => void;
  onSave: (next: Ingredient) => void;
};

function startingAmount(ingredient: Ingredient): number {
  if (ingredient.kind === 'food' && ingredient.portionId && !ingredient.isPerServing) {
    return ingredient.referenceGrams;
  }

  return ingredient.amount;
}

export function IngredientAmountSheet({ ingredient, onClose, onSave }: IngredientAmountSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const [foodDraft, setFoodDraft] = useKeyedState<FoodAmountValue>(
    () => ({
      amount: ingredient ? startingAmount(ingredient) : 0,
      enteredUnit: ingredient?.kind === 'food' ? ingredient.enteredUnit : undefined,
      enteredAmount: ingredient?.kind === 'food' ? ingredient.enteredAmount : undefined,
    }),
    [ingredient?.localId]
  );
  const [recipeGrams, setRecipeGrams] = useKeyedState<number>(
    () => ingredient?.amount ?? 0,
    [ingredient?.localId]
  );

  if (!ingredient) {
    return null;
  }

  const handleSave = () => {
    if (ingredient.kind === 'food') {
      const base = rescaleIngredient(
        { ...ingredient, amount: startingAmount(ingredient) },
        foodDraft.amount
      );
      onSave({
        ...base,
        portionId: ingredient.isPerServing ? ingredient.portionId : undefined,
        enteredUnit: foodDraft.enteredUnit,
        enteredAmount: foodDraft.enteredAmount,
        gramsPerMl: foodDraft.gramsPerMl,
      });
      return;
    }

    onSave(rescaleIngredient(ingredient, recipeGrams));
  };

  const canSave = ingredient.kind === 'food' ? foodDraft.amount > 0 : recipeGrams > 0;

  let body: React.ReactNode;
  if (ingredient.kind === 'food') {
    body = (
      <FoodAmountInput
        label={t('food.addFoodItemToMeal.amount')}
        foodName={ingredient.name}
        basis={ingredient.isPerServing ? 'per_serving' : 'per_100g'}
        value={foodDraft}
        foodGramsPerMl={ingredient.foodGramsPerMl}
        onChange={setFoodDraft}
        testID="ingredient-amount-input"
      />
    );
  } else {
    body = (
      <RecipeAmountInput
        label={t('food.addFoodItemToMeal.amount')}
        basis={ingredient.recipeBasis}
        referenceGrams={ingredient.recipeReferenceGrams}
        recipeServingsCount={ingredient.recipeServingsCount}
        amountGrams={recipeGrams}
        onChange={setRecipeGrams}
      />
    );
  }

  return (
    <BottomPopUp
      visible
      onClose={onClose}
      title={t('food.createMeal.amountSheet.title')}
      subtitle={ingredient.name}
      footer={
        <Button
          label={t('food.createMeal.amountSheet.apply')}
          variant="gradientCta"
          size="md"
          width="full"
          icon={Check}
          disabled={!canSave}
          onPress={handleSave}
        />
      }
    >
      <View style={{ gap: theme.spacing.gap.md, paddingBottom: theme.spacing.padding.md }}>
        {body}
        {ingredient.kind === 'subrecipe' ? (
          <Text
            style={{
              fontSize: theme.typography.fontSize.xs,
              color: theme.colors.text.secondary,
            }}
          >
            {t('food.createMeal.amountSheet.recipeHint')}
          </Text>
        ) : null}
      </View>
    </BottomPopUp>
  );
}
