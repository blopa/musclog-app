import { AlertCircle, Repeat, Trash2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { InfoCard } from '@/components/cards/InfoCard';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import type { MicrosData } from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type { MealType } from '@/database/models/NutritionLog';
import { FoodService } from '@/database/services/FoodService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';
import { isPlausibleGramsPerMl } from '@/utils/foodVolume';
import {
  type IngredientDraft,
  mismatchedMacroCalories,
  portionNutrition,
} from '@/utils/ingredientDraft';
import type { MealPlanNutritionPer100g } from '@/utils/mealPlanContract';

import { ConfirmationModal } from './ConfirmationModal';
import EditFoodModal from './EditFoodModal';
import { FoodSearchModal } from './FoodSearchModal';
import { FullScreenModal } from './FullScreenModal';

function MacroCheck({
  nutrition,
  micros,
  onAccept,
}: {
  nutrition: MealPlanNutritionPer100g;
  micros?: MicrosData;
  onAccept: (calories: number) => void;
}) {
  const { t } = useTranslation();
  const energy = useEnergyUnit();
  const inferred = mismatchedMacroCalories(nutrition, micros);
  if (inferred === undefined) {
    return null;
  }

  const formatted = energy.formatEnergyWithUnit(inferred, { maximumFractionDigits: 1 });
  return (
    <View className="gap-1">
      <InfoCard
        variant="warning"
        icon={AlertCircle}
        label={t('food.foodDetails.caloriesTooLowTitle')}
        message={t('food.foodDetails.caloriesTooLowBody', { inferred: formatted })}
        expandable={false}
        size="sm"
      />
      <TextButton
        label={t('food.foodDetails.caloriesTooLowAction', { inferred: formatted })}
        onPress={() => onAccept(inferred)}
      />
    </View>
  );
}

type Props<Origin> = {
  initial: IngredientDraft<Origin>;
  onClose: () => void;
  onApply: (draft: IngredientDraft<Origin>) => void;
  onRemove?: () => void;
  onReplace: (
    draft: IngredientDraft<Origin>,
    pick: UnifiedFoodResult
  ) => Promise<IngredientDraft<Origin> | null> | IngredientDraft<Origin> | null;
  onReplaceMeal?: (
    draft: IngredientDraft<Origin>,
    meal: Meal
  ) => Promise<IngredientDraft<Origin> | null> | IngredientDraft<Origin> | null;
  gramsRange: readonly [number, number];
  maxNameLength: number;
  mealType?: MealType;
  searchQuery?: string;
  getLocalFoodId?: (origin: Origin) => string | undefined;
};

export function DraftIngredientDetailsModal<Origin>({
  initial,
  onClose,
  onApply,
  onRemove,
  onReplace,
  onReplaceMeal,
  gramsRange,
  maxNameLength,
  mealType,
  searchQuery,
  getLocalFoodId,
}: Props<Origin>) {
  const { t } = useTranslation();
  const { intuitiveEatingMode } = useSettings();
  const [draft, setDraft] = useState(initial);
  const localFoodId = draft.origin ? (getLocalFoodId?.(draft.origin) ?? null) : null;
  const { value: food } = useKeyedAsync(
    localFoodId,
    async (id) => (await FoodService.getLiveFoodsByIds([id])).get(id),
    undefined,
    { scope: 'DraftIngredientDetailsModal.portions' }
  );
  const [editing, setEditing] = useState(false);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useSubModalVisibility(true);
  const nested = useCloseAfterNestedModals(() => onRemove?.());
  const active = useRef(true);
  const pending = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const validAmount =
    Number.isFinite(draft.grams) && draft.grams >= gramsRange[0] && draft.grams <= gramsRange[1];
  const setAmount = (next: FoodAmountValue) =>
    setDraft((current) => ({
      ...current,
      grams: next.amount,
      enteredUnit: next.enteredUnit,
      enteredAmount: next.enteredAmount,
      gramsPerMl: next.gramsPerMl,
    }));
  const detachedDensity = (current: IngredientDraft<Origin>) =>
    current.enteredUnit !== undefined &&
    current.gramsPerMl === undefined &&
    isPlausibleGramsPerMl(food?.gramsPerMl)
      ? { gramsPerMl: food.gramsPerMl }
      : {};
  const replace = async (
    resolve: () => Promise<IngredientDraft<Origin> | null> | IngredientDraft<Origin> | null
  ) => {
    if (pending.current || !validAmount) {
      return;
    }

    pending.current = true;
    setSearching(false);
    setBusy(true);
    try {
      const result = await resolve();
      if (result && active.current) {
        const { enteredUnit: _u, enteredAmount: _a, gramsPerMl: _d, ...clean } = result;
        setDraft(clean);
      }
    } finally {
      pending.current = false;
      if (active.current) {
        setBusy(false);
      }
    }
  };

  const acceptCalories = (calories: number) =>
    setDraft((current) => ({
      ...current,
      ...detachedDensity(current),
      nutritionPer100g: { ...current.nutritionPer100g, calories },
      origin: null,
      sourceLabel: t('food.estimateReview.estimate'),
    }));
  const nutrients = portionNutrition(draft.nutritionPer100g, validAmount ? draft.grams : 0);
  const micros = draft.microsPer100g;
  const macroMismatch = mismatchedMacroCalories(draft.nutritionPer100g, micros);
  const content = (
    <View className="px-4 pb-4" pointerEvents={busy ? 'none' : 'auto'}>
      <FoodNutritionSectionCard
        food={{
          name: draft.name,
          category: draft.sourceLabel,
          calories: nutrients.calories,
          protein: nutrients.protein,
          carbs: nutrients.carbs,
          fat: nutrients.fat,
        }}
        canEdit={!busy}
        mode="food"
        onEditPress={() => setEditing(true)}
        nutritionalData={{
          fiber: draft.nutritionPer100g.fiber,
          saturatedFat: micros?.saturatedFat ?? 0,
          sodium: micros?.sodium ?? 0,
          sugar: micros?.sugar,
          alcohol: micros?.alcohol,
          potassium: micros?.potassium,
          magnesium: micros?.magnesium,
          zinc: micros?.zinc,
        }}
        servingSize={validAmount ? draft.grams : 0}
        isLoadingDetails={false}
        intuitiveMode={intuitiveEatingMode}
        caloriesTooLowWarning={
          macroMismatch !== undefined && !intuitiveEatingMode
            ? { inferredCalories: macroMismatch, onAccept: () => acceptCalories(macroMismatch) }
            : undefined
        }
      />
      <View className="mt-6 gap-4">
        <FoodAmountInput
          basis="per_100g"
          foodName={draft.name}
          food={food}
          foodGramsPerMl={food?.gramsPerMl}
          value={{
            amount: draft.grams,
            enteredUnit: draft.enteredUnit,
            enteredAmount: draft.enteredAmount,
            gramsPerMl: draft.gramsPerMl,
          }}
          onChange={setAmount}
          showUnitSelector
          allowVolume
          massFractionDigits={2}
          framed
        />
        {!validAmount ? (
          <Text className="text-sm text-status-error">
            {t('food.estimateReview.invalidAmount')}
          </Text>
        ) : null}
        <TextButton
          label={t('food.estimateReview.replaceIngredient')}
          icon={Repeat}
          align="center"
          disabled={busy || !validAmount}
          onPress={() => setSearching(true)}
        />
        {!onRemove ? (
          <Text className="text-xs text-text-secondary">
            {t('food.estimateReview.lastIngredient')}
          </Text>
        ) : null}
      </View>
    </View>
  );

  return (
    <FullScreenModal
      visible
      title={t('food.estimateReview.ingredientDetails')}
      onClose={onClose}
      closable={!busy}
      footer={
        <View className="gap-3">
          {onRemove ? (
            <Button
              variant="roseOutline"
              width="full"
              icon={Trash2}
              label={t('food.estimateReview.removeIngredient')}
              onPress={() => setConfirmingRemove(true)}
              disabled={busy || editing || searching || confirmingRemove}
            />
          ) : null}
          <Button
            variant="accent"
            width="full"
            label={t('food.estimateReview.applyChanges')}
            disabled={!validAmount || busy || editing || searching || confirmingRemove}
            loading={busy}
            onPress={() => onApply(draft)}
          />
        </View>
      }
    >
      {content}
      <NestedModalScope closer={nested}>
        {confirmingRemove ? (
          <ConfirmationModal
            visible
            variant="destructive"
            title={t('food.estimateReview.removeTitle')}
            message={t('food.estimateReview.removeMessage', { name: draft.name })}
            confirmLabel={t('food.estimateReview.removeConfirm')}
            onClose={() => setConfirmingRemove(false)}
            onConfirm={() => {
              setConfirmingRemove(false);
              nested.closeAfterNested();
            }}
          />
        ) : null}
      </NestedModalScope>
      {editing ? (
        <EditFoodModal
          mode="draft"
          visible
          food={{
            name: draft.name,
            ...draft.nutritionPer100g,
            micros: draft.microsPer100g,
            isFavorite: false,
          }}
          maxNameLength={maxNameLength}
          onClose={() => setEditing(false)}
          onSaveDraft={(updates) => {
            if (Object.keys(updates).length === 0) {
              return;
            }

            setDraft((current) => ({
              ...current,
              ...detachedDensity(current),
              name: updates.name ?? current.name,
              nutritionPer100g: {
                calories: updates.calories ?? current.nutritionPer100g.calories,
                protein: updates.protein ?? current.nutritionPer100g.protein,
                carbs: updates.carbs ?? current.nutritionPer100g.carbs,
                fat: updates.fat ?? current.nutritionPer100g.fat,
                fiber: updates.fiber ?? current.nutritionPer100g.fiber,
              },
              microsPer100g: updates.micros ?? current.microsPer100g,
              origin: null,
              sourceLabel: t('food.estimateReview.estimate'),
            }));
          }}
          renderNutritionNotice={(food, acceptCalories) => (
            <MacroCheck nutrition={food} micros={food.micros} onAccept={acceptCalories} />
          )}
        />
      ) : null}
      {searching ? (
        <FoodSearchModal
          visible
          initialQuery={searchQuery ?? draft.name}
          mealType={mealType}
          onClose={() => setSearching(false)}
          onFoodPicked={(pick) => void replace(() => onReplace(draft, pick))}
          onMealPicked={
            onReplaceMeal ? (meal) => void replace(() => onReplaceMeal(draft, meal)) : undefined
          }
        />
      ) : null}
    </FullScreenModal>
  );
}
