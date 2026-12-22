import { AlertCircle, ArrowLeftRight, ChevronRight, Edit3, Utensils } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { InfoCard } from '@/components/cards/InfoCard';
import { MealPrepMacroTiles } from '@/components/nutrition/mealPrep/MealPrepMacroTiles';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { Button } from '@/components/theme/Button';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { IconBadge } from '@/components/theme/IconBadge';
import { ServingSizeSelector } from '@/components/ServingSizeSelector';
import { TextButton } from '@/components/theme/TextButton';
import type { MicrosData } from '@/database/models/Food';
import type { MealType } from '@/database/models/NutritionLog';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { FoodService } from '@/database/services/FoodService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import {
  type IngredientDraft,
  mismatchedMacroCalories,
  portionNutrition,
} from '@/utils/ingredientDraft';
import type { MealPlanNutritionPer100g } from '@/utils/mealPlanContract';
import { isPlated, listCardTone } from '@/utils/skin';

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
  gramsRange: readonly [number, number];
  maxNameLength: number;
  mealType?: MealType;
  getLocalFoodId?: (origin: Origin) => string | undefined;
};

export function DraftIngredientDetailsModal<Origin>({
  initial,
  onClose,
  onApply,
  onRemove,
  onReplace,
  gramsRange,
  maxNameLength,
  mealType,
  getLocalFoodId,
}: Props<Origin>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const energy = useEnergyUnit();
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
  const setGrams = (grams: number) => setDraft((current) => ({ ...current, grams }));
  const replace = async (pick: UnifiedFoodResult) => {
    if (pending.current || !validAmount) {
      return;
    }
    pending.current = true;
    setSearching(false);
    setBusy(true);
    try {
      const result = await onReplace(draft, pick);
      if (result && active.current) {
        setDraft(result);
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
      nutritionPer100g: { ...current.nutritionPer100g, calories },
      origin: null,
      sourceLabel: t('food.estimateReview.estimate'),
    }));
  const nutrients = portionNutrition(draft.nutritionPer100g, validAmount ? draft.grams : 0);
  const action = (label: string, icon: typeof Edit3, onPress: () => void, disabled = busy) => (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      className="border-border-light min-h-12 flex-row items-center gap-3 border-t py-3 active:opacity-70"
      onPress={onPress}
    >
      <IconBadge
        icon={icon}
        tone="paper"
        color={theme.colors.accent.primary}
        backgroundColor={theme.colors.accent.primary10}
      />
      <Text className="text-text-primary min-w-0 flex-1 text-sm font-medium">{label}</Text>
      <ChevronIndicator
        icon={ChevronRight}
        size={theme.iconSize.md}
        color={theme.colors.text.secondary}
      />
    </Pressable>
  );
  const content = (
    <View className="gap-4 p-3" pointerEvents={busy ? 'none' : 'auto'}>
      {!intuitiveEatingMode ? (
        <View className="gap-2">
          <Text className="text-text-secondary text-sm">
            {t('food.estimateReview.portionNutrition')}
          </Text>
          <Text className="text-text-primary text-xl font-bold">
            {energy.formatEnergyWithUnit(nutrients.calories)}
          </Text>
          <MealPrepMacroTiles values={nutrients} compact />
          <MacroCheck
            nutrition={draft.nutritionPer100g}
            micros={draft.microsPer100g}
            onAccept={acceptCalories}
          />
        </View>
      ) : null}
      {action(t('food.foodDetails.editFoodInfo'), Edit3, () => setEditing(true))}
      <ServingSizeSelector
        value={draft.grams}
        onChange={setGrams}
        showUnitSelector
        massFractionDigits={2}
        food={food}
      />
      {!validAmount ? (
        <Text className="text-status-error text-sm">{t('food.estimateReview.invalidAmount')}</Text>
      ) : null}
      {action(
        t('food.estimateReview.replaceIngredient'),
        ArrowLeftRight,
        () => setSearching(true),
        busy || !validAmount
      )}
      {!onRemove ? (
        <Text className="text-text-secondary text-xs">
          {t('food.estimateReview.lastIngredient')}
        </Text>
      ) : null}
    </View>
  );

  return (
    <FullScreenModal
      visible
      title={t('food.estimateReview.ingredientDetails')}
      onClose={onClose}
      closable={!busy}
      footer={
        <View className="gap-1">
          {onRemove ? (
            <TextButton
              tone="danger"
              align="center"
              label={t('food.estimateReview.removeIngredient')}
              onPress={onRemove}
              disabled={busy || editing || searching}
            />
          ) : null}
          <Button
            variant="accent"
            width="full"
            label={t('food.estimateReview.applyChanges')}
            disabled={!validAmount || busy || editing || searching}
            loading={busy}
            onPress={() => onApply(draft)}
          />
        </View>
      }
    >
      <View className="px-4 py-4">
        {isPlated(theme.skin) ? (
          <PlatedBandCard
            title={draft.name}
            subtitle={draft.sourceLabel}
            tone={listCardTone(0)}
            plateTone={listCardTone(0)}
            leading={
              <IconBadge
                icon={Utensils}
                tone="paper"
                color={theme.colors.accent.primary}
                backgroundColor={theme.colors.accent.primary10}
              />
            }
          >
            {content}
          </PlatedBandCard>
        ) : (
          <GenericCard variant="flat">
            <View className="gap-1 px-3 pt-3">
              <Text className="text-text-primary text-lg font-semibold">{draft.name}</Text>
              <Text className="text-text-secondary text-sm">{draft.sourceLabel}</Text>
            </View>
            {content}
          </GenericCard>
        )}
      </View>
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
            if (Object.keys(updates).length === 0) return;
            setDraft((current) => ({
              ...current,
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
          initialQuery={draft.name}
          mealType={mealType}
          onClose={() => setSearching(false)}
          onFoodPicked={(pick) => void replace(pick)}
        />
      ) : null}
    </FullScreenModal>
  );
}
