import { CookingPot, Search, UtensilsCrossed } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import type { SelectorOption } from 'platework/src/components/OptionsMultiSelector/utils';
import { OptionsSelector } from 'platework/src/components/OptionsSelector';
import { PickerButton } from 'platework/src/components/PickerButton';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { StepperInput } from 'platework/src/components/StepperInput';
import { TextInput } from 'platework/src/components/TextInput';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { PlatedList } from 'platework/src/skin/PlatedList';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { PickerFieldSurface } from '@/components/modals/PickerFieldSurface';
import type Meal from '@/database/models/Meal';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

import { type IngredientLine, PrepNote, usePrepFormat } from './mealPrepUi';

export function QuantityStepper({
  label,
  value,
  onChange,
  step = 1,
  min = step,
  max,
  unit,
  maxFractionDigits = 2,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  maxFractionDigits?: number;
}) {
  const clamp = (next: number) => {
    const roundedValue = roundToDecimalPlaces(next, maxFractionDigits);
    return Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min, roundedValue));
  };

  return (
    <StepperInput
      label={label}
      value={value}
      unit={unit}
      step={step}
      maxFractionDigits={maxFractionDigits}
      onChangeValue={(next) => onChange(clamp(next))}
      onIncrement={() => onChange(clamp(value + step))}
      onDecrement={() => onChange(clamp(value - step))}
    />
  );
}

export function NoteField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = usePrepFormat();
  return (
    <TextInput label={t('meals.prep.note')} value={value} onChangeText={onChange} maxLength={500} />
  );
}

export function IngredientsPreview({
  lines,
  factor = 1,
}: {
  lines: IngredientLine[];
  factor?: number;
}) {
  const { t, num } = usePrepFormat();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin) ? theme.skin : undefined;
  if (lines.length === 0) {
    return null;
  }

  const rows = lines.map(({ name, grams }, index) => (
    <View
      key={String(index)}
      className={`flex-row justify-between gap-3 ${plated ? 'items-center px-4 py-2.5' : 'items-baseline'}`}
    >
      <Text
        className="min-w-0 flex-1 text-sm text-text-primary"
        numberOfLines={plated ? undefined : 2}
      >
        {name}
      </Text>
      <Text
        className={`shrink-0 text-sm tabular-nums ${plated ? 'font-semibold text-text-primary' : 'text-text-secondary'}`}
      >
        {t('meals.prep.gramsValue', { amount: num(grams * factor) })}
      </Text>
    </View>
  ));

  if (plated) {
    const tone = plated.tones.primary;
    return (
      <PlatedList
        header={
          <View className="px-4 py-2.5" style={{ backgroundColor: tone.fill }}>
            <Text
              accessibilityRole="header"
              className="text-base font-semibold"
              style={[{ color: tone.ink }, displayFont]}
            >
              {t('meals.prep.ingredientsPreview')}
            </Text>
          </View>
        }
      >
        {rows}
      </PlatedList>
    );
  }

  return (
    <View className="gap-2">
      <SectionLabel>{t('meals.prep.ingredientsPreview')}</SectionLabel>
      <GenericCard containerStyle={{ borderColor: theme.colors.border.light }}>
        <View className="gap-1 p-3">{rows}</View>
      </GenericCard>
    </View>
  );
}

function RecipePickerModal({
  meals,
  selectedId,
  onSelect,
  onClose,
}: {
  meals: Meal[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const { t, servings } = usePrepFormat();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase();
  const options: SelectorOption<string>[] = meals
    .filter((meal) => !needle || (meal.name ?? '').toLocaleLowerCase().includes(needle))
    .map((meal) => ({
      id: meal.id,
      label: meal.name ?? '',
      description:
        [meal.recipeServingsCount ? servings(meal.recipeServingsCount) : '', meal.description]
          .filter(Boolean)
          .join(' · ') || t('meals.prep.savedRecipe'),
      icon: UtensilsCrossed,
      iconBgColor: theme.colors.tint.primary10,
      iconColor: theme.colors.accent.primary,
      imageUrl: meal.imageUrl || undefined,
    }));

  return (
    <FullScreenModal visible title={t('meals.prep.chooseRecipe')} onClose={onClose}>
      <View className="gap-4 px-4 pb-8 pt-5">
        <TextInput
          label=""
          value={query}
          onChangeText={setQuery}
          placeholder={t('meals.prep.searchRecipes')}
          icon={<Search size={theme.iconSize.lg} color={theme.colors.text.tertiary} />}
          maxLength={200}
        />
        {options.length > 0 ? (
          <OptionsSelector
            title=""
            options={options}
            selectedId={selectedId}
            onSelect={(id) => {
              onSelect(id);
              onClose();
            }}
          />
        ) : (
          <View className="items-center py-12">
            <PrepNote>
              {meals.length === 0 ? t('meals.prep.noRecipes') : t('meals.prep.noRecipeMatch')}
            </PrepNote>
          </View>
        )}
      </View>
    </FullScreenModal>
  );
}

export function RecipeField({
  meals,
  recipeId,
  onChange,
  locked = false,
}: {
  meals: Meal[];
  recipeId: string;
  onChange: (id: string) => void;
  locked?: boolean;
}) {
  const { t, servings } = usePrepFormat();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const selected = meals.find((meal) => meal.id === recipeId);
  const body = selected ? (
    <View className="min-w-0 flex-1 flex-row items-center gap-3">
      <CookingPot size={theme.iconSize.md} color={theme.colors.accent.primary} />
      <View className="min-w-0 flex-1">
        <Text className="text-base font-semibold text-text-primary" numberOfLines={2}>
          {selected.name}
        </Text>
        {selected.recipeServingsCount ? (
          <Text className="text-sm text-text-secondary">
            {t('meals.prep.recipeMakes', { servings: servings(selected.recipeServingsCount) })}
          </Text>
        ) : null}
      </View>
    </View>
  ) : null;

  return (
    <View className="gap-2">
      <SectionLabel>{t('meals.prep.recipe')}</SectionLabel>
      {selected && locked ? (
        <GenericCard variant="flat">
          <View className="p-4">{body}</View>
        </GenericCard>
      ) : selected ? (
        <PickerFieldSurface
          onPress={() => setOpen(true)}
          disabled={false}
          embedded={false}
          isCompact={false}
        >
          {body}
        </PickerFieldSurface>
      ) : (
        <PickerButton
          label={t('meals.prep.chooseRecipe')}
          icon={<UtensilsCrossed size={theme.iconSize.md} color={theme.colors.accent.primary} />}
          onPress={() => setOpen(true)}
          testID="meal-prep-choose-recipe"
        />
      )}
      {open && !locked ? (
        <RecipePickerModal
          meals={meals}
          selectedId={recipeId}
          onSelect={onChange}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}
