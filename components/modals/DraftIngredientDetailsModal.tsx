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
import { StepperInlineInput } from '@/components/theme/StepperInlineInput';
import { TextButton } from '@/components/theme/TextButton';
import { TextInput } from '@/components/theme/TextInput';
import type { MealType } from '@/database/models/NutritionLog';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import {
  type IngredientDraft,
  mismatchedMacroCalories,
  portionNutrition,
} from '@/utils/ingredientDraft';
import { getDecimalSeparator, parseStrictLocalizedNumber } from '@/utils/localizedDecimalInput';
import {
  isPlausibleMealPlanNutrition,
  type MealPlanNutritionPer100g,
  mealPlanNutritionSchema,
} from '@/utils/mealPlanContract';
import { isPlated, listCardTone } from '@/utils/skin';

import { FoodSearchModal } from './FoodSearchModal';
import { FullScreenModal } from './FullScreenModal';

const NUTRIENTS = [
  { key: 'calories', label: 'food.calories' },
  { key: 'protein', label: 'food.macros.protein' },
  { key: 'carbs', label: 'food.estimateReview.totalCarbs' },
  { key: 'fat', label: 'food.macros.fat' },
  { key: 'fiber', label: 'food.macros.fiber' },
] as const;
type EditFields = Record<keyof MealPlanNutritionPer100g | 'name', string>;

function MacroCheck({
  nutrition,
  onAccept,
}: {
  nutrition: MealPlanNutritionPer100g;
  onAccept: (calories: number) => void;
}) {
  const { t } = useTranslation();
  const energy = useEnergyUnit();
  const inferred = mismatchedMacroCalories(nutrition);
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

function EditNutrition<Origin>({
  draft,
  onClose,
  onApply,
  maxNameLength,
}: {
  draft: IngredientDraft<Origin>;
  onClose: () => void;
  onApply: (draft: IngredientDraft<Origin>) => void;
  maxNameLength: number;
}) {
  const { t } = useTranslation();
  const energy = useEnergyUnit();
  const { locale, formatDecimal } = useFormatAppNumber();
  const separator = getDecimalSeparator(locale);
  const toString = (value: number) => formatDecimal(value, 2, { useGrouping: false });
  const [initial] = useState<EditFields>(() => ({
    name: draft.name,
    calories: toString(energy.toDisplay(draft.nutritionPer100g.calories)),
    protein: toString(draft.nutritionPer100g.protein),
    carbs: toString(draft.nutritionPer100g.carbs),
    fat: toString(draft.nutritionPer100g.fat),
    fiber: toString(draft.nutritionPer100g.fiber),
  }));
  const [fields, setFields] = useState(initial);
  const value = (key: keyof MealPlanNutritionPer100g) => {
    if (fields[key] === initial[key]) {
      return draft.nutritionPer100g[key];
    }
    const parsed = parseStrictLocalizedNumber(fields[key], separator);
    return parsed === null ? NaN : key === 'calories' ? energy.fromDisplay(parsed) : parsed;
  };
  const nutrition = mealPlanNutritionSchema.safeParse({
    calories: value('calories'),
    protein: value('protein'),
    carbs: value('carbs'),
    fat: value('fat'),
    fiber: value('fiber'),
  });
  const valid =
    fields.name.trim().length > 0 &&
    nutrition.success &&
    isPlausibleMealPlanNutrition(nutrition.data);
  const apply = () => {
    if (!nutrition.success || !valid) {
      return;
    }
    const name = fields.name.trim();
    const unchanged =
      name === draft.name &&
      NUTRIENTS.every(({ key }) => nutrition.data[key] === draft.nutritionPer100g[key]);
    onApply(
      unchanged
        ? draft
        : {
            ...draft,
            name,
            nutritionPer100g: nutrition.data,
            origin: null,
            sourceLabel: t('food.estimateReview.estimate'),
          }
    );
  };

  return (
    <FullScreenModal
      visible
      title={t('food.foodDetails.editFoodInfo')}
      onClose={onClose}
      footer={
        <Button
          label={t('common.save')}
          variant="accent"
          width="full"
          onPress={apply}
          disabled={!valid}
        />
      }
    >
      <View className="gap-4 px-4 py-4">
        <TextInput
          label={t('food.foodDetails.foodName')}
          value={fields.name}
          maxLength={Math.max(maxNameLength, draft.name.length)}
          onChangeText={(name) => setFields((current) => ({ ...current, name }))}
        />
        <Text className="text-sm font-semibold text-text-secondary">
          {t('food.foodDetails.macrosPer100g')}
        </Text>
        {NUTRIENTS.map(({ key, label }) => (
          <TextInput
            key={key}
            label={`${t(label)} (${key === 'calories' ? energy.unitLabel : 'g'})`}
            value={fields[key]}
            inputMode="decimal"
            onChangeText={(text) => setFields((current) => ({ ...current, [key]: text }))}
          />
        ))}
        {nutrition.success ? (
          <MacroCheck
            nutrition={nutrition.data}
            onAccept={(calories) =>
              setFields((current) => ({
                ...current,
                calories: toString(energy.toDisplay(calories)),
              }))
            }
          />
        ) : null}
        {!valid ? (
          <Text className="text-sm text-status-error">
            {t('food.estimateReview.invalidNutrition')}
          </Text>
        ) : null}
      </View>
    </FullScreenModal>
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
}: Props<Origin>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const energy = useEnergyUnit();
  const mass = useFoodMass();
  const { intuitiveEatingMode } = useSettings();
  const [draft, setDraft] = useState(initial);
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
      className="min-h-12 flex-row items-center gap-3 border-t border-border-light py-3 active:opacity-70"
      onPress={onPress}
    >
      <IconBadge
        icon={icon}
        tone="paper"
        color={theme.colors.accent.primary}
        backgroundColor={theme.colors.accent.primary10}
      />
      <Text className="min-w-0 flex-1 text-sm font-medium text-text-primary">{label}</Text>
      <ChevronIndicator
        icon={ChevronRight}
        size={theme.iconSize.md}
        color={theme.colors.text.secondary}
      />
    </Pressable>
  );
  const content = (
    <View className="gap-4 p-3" pointerEvents={busy ? 'none' : 'auto'}>
      <StepperInlineInput
        label={t('food.foodDetails.portionSize')}
        value={mass.toDisplay(draft.grams)}
        onChangeValue={(value) => setGrams(mass.gramsAfterEdit(draft.grams, value, 2))}
        onIncrement={() =>
          setGrams(
            Math.min(gramsRange[1], Math.max(gramsRange[0], draft.grams + mass.stepGrams(5)))
          )
        }
        onDecrement={() => setGrams(Math.max(gramsRange[0], draft.grams - mass.stepGrams(5)))}
        unit={mass.unitLabel}
        maxFractionDigits={2}
        step={mass.toDisplay(mass.stepGrams(5))}
      />
      {!validAmount ? (
        <Text className="text-sm text-status-error">{t('food.estimateReview.invalidAmount')}</Text>
      ) : null}
      {!intuitiveEatingMode ? (
        <View className="gap-2">
          <Text className="text-sm text-text-secondary">
            {t('food.estimateReview.portionNutrition')}
          </Text>
          <Text className="text-xl font-bold text-text-primary">
            {energy.formatEnergyWithUnit(nutrients.calories)}
          </Text>
          <MealPrepMacroTiles values={nutrients} compact />
          <MacroCheck nutrition={draft.nutritionPer100g} onAccept={acceptCalories} />
        </View>
      ) : null}
      {action(t('food.foodDetails.editFoodInfo'), Edit3, () => setEditing(true))}
      {action(
        t('food.estimateReview.replaceIngredient'),
        ArrowLeftRight,
        () => setSearching(true),
        busy || !validAmount
      )}
      {!onRemove ? (
        <Text className="text-xs text-text-secondary">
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
              <Text className="text-lg font-semibold text-text-primary">{draft.name}</Text>
              <Text className="text-sm text-text-secondary">{draft.sourceLabel}</Text>
            </View>
            {content}
          </GenericCard>
        )}
      </View>
      {editing ? (
        <EditNutrition
          draft={draft}
          maxNameLength={maxNameLength}
          onClose={() => setEditing(false)}
          onApply={(next) => {
            setDraft(next);
            setEditing(false);
          }}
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
