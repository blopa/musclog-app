import { randomUUID } from 'expo-crypto';
import { Box, CalendarDays, Check, CookingPot, Plus, Scale, Trash2 } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { TimePickerInput } from '@/components/modals/TimePickerInput';
import { TimePickerModal } from '@/components/modals/TimePickerModal';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { TextButton } from '@/components/theme/TextButton';
import { TextInput } from '@/components/theme/TextInput';
import type { MealType } from '@/database/models';
import type Meal from '@/database/models/Meal';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';
import {
  formatLocalCalendarDayIso,
  localCalendarDayPlusDays,
  parseLocalCalendarDate,
} from '@/utils/calendarDate';

import {
  MEALS,
  OptionalNote,
  positiveNumber,
  PrepCaption,
  PrepCard,
  PrepDate,
  PrepMealTypes,
  PrepTitle,
  TODAY,
  type PrepBatch,
  type PrepCook,
  type PrepReservation,
  type PrepShoppingItem,
  useIngredientsPreview,
  usePrepText,
} from './mealPrepUi';

export type PrepTab = 'batches' | 'history' | 'cooks' | 'shopping' | 'agenda';

type FormProps = {
  onClose: () => void;
};

type Commit = {
  action?: () => Promise<unknown>;
  after?: () => void;
};

function Form({
  title,
  onClose,
  label,
  action,
  after,
  children,
  icon = Check,
  destructive = false,
  sheet = false,
}: FormProps &
  Commit & {
    title: string;
    label: string;
    children: ReactNode;
    icon?: typeof Check;
    destructive?: boolean;
    sheet?: boolean;
  }) {
  const { tr } = usePrepText();
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const writing = useRef(false);

  const submit = async () => {
    if (!action || writing.current) return;
    writing.current = true;
    setBusy(true);
    setError(false);
    try {
      await action();
      (after ?? onClose)();
    } catch (error) {
      console.warn('Meal Prep action failed', error);
      setError(true);
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };

  const footer = (
    <View className="gap-2">
      {error ? (
        <Text accessibilityRole="alert" style={{ color: theme.colors.status.error }}>
          {tr(
            'saveError',
            'Could not save this change. Check the date and available portions, then try again.'
          )}
        </Text>
      ) : null}
      <Button
        label={label}
        icon={icon}
        variant={destructive ? 'discard' : 'gradientCta'}
        width="full"
        loading={busy}
        disabled={!action || busy}
        onPress={() => void submit()}
      />
    </View>
  );
  if (sheet) {
    return (
      <BottomPopUp
        visible
        title={title}
        onClose={busy ? undefined : onClose}
        maxHeight="92%"
        footer={footer}
      >
        <View className="gap-4">{children}</View>
      </BottomPopUp>
    );
  }
  return (
    <FullScreenModal visible title={title} onClose={onClose} closable={!busy} footer={footer}>
      <View className="gap-4 px-4 pb-8 pt-5">{children}</View>
    </FullScreenModal>
  );
}

function QuantityField({
  label,
  value,
  onChange,
  editable = true,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  editable?: boolean;
}) {
  return (
    <TextInput
      label={label}
      value={value}
      onChangeText={onChange}
      inputMode="decimal"
      editable={editable}
      maxLength={14}
    />
  );
}

function RecipeMultiplierField({
  value,
  onChange,
  editable,
}: {
  value: string;
  onChange: (value: string) => void;
  editable?: boolean;
}) {
  const { tr } = usePrepText();

  return (
    <View className="gap-1">
      <QuantityField
        label={tr('recipeMultiplier', 'Recipe multiplier')}
        value={value}
        onChange={onChange}
        editable={editable}
      />
      <PrepCaption>
        {tr(
          'recipeMultiplierHelp',
          '1× uses the recipe as written. Enter 2 to double it or 0.5 to halve it.'
        )}
      </PrepCaption>
    </View>
  );
}

function RecipePicker({
  meals,
  chosen,
  onChange,
}: {
  meals: Meal[];
  chosen?: string;
  onChange: (id: string) => void;
}) {
  const { tr } = usePrepText();
  const [query, setQuery] = useState('');
  const selected = meals.find((meal) => meal.id === chosen);
  const candidates = meals.filter((meal) =>
    meal.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  );
  return (
    <View className="gap-2">
      {selected ? (
        <PrepCaption>
          {tr('selectedRecipe', 'Selected: {{name}}', { name: selected.name })}
        </PrepCaption>
      ) : null}
      <TextInput
        label={tr('selectRecipe', 'Choose a saved recipe')}
        placeholder={tr('searchRecipes', 'Search your recipes')}
        value={query}
        onChangeText={setQuery}
        maxLength={200}
      />
      <View className="flex-row flex-wrap gap-2">
        {candidates.slice(0, 12).map((meal) => (
          <Chip
            key={meal.id}
            label={meal.name}
            selected={meal.id === chosen}
            role="radio"
            onPress={() => onChange(meal.id)}
          />
        ))}
      </View>
      {candidates.length > 12 ? (
        <PrepCaption>{tr('moreRecipes', 'Search to see more recipes.')}</PrepCaption>
      ) : null}
      {candidates.length === 0 ? (
        <PrepCaption>{tr('noRecipeMatch', 'No saved recipes match.')}</PrepCaption>
      ) : null}
    </View>
  );
}

export function BatchForm({
  meals,
  recipe,
  batch,
  cook,
  onClose,
  onSaved,
}: FormProps & {
  meals: Meal[];
  recipe?: Meal;
  batch?: PrepBatch;
  cook?: PrepCook;
  onSaved: () => void;
}) {
  const { tr, num } = usePrepText();
  const [recipeId, setRecipeId] = useState(recipe?.id ?? cook?.recipeId ?? '');
  const picked = meals.find((meal) => meal.id === recipeId) ?? recipe;
  const [name, setName] = useState(batch?.name ?? '');
  const [multiplier, setMultiplier] = useState(String(batch?.multiplier ?? cook?.multiplier ?? 1));
  const [servings, setServings] = useState(
    String(batch?.servings ?? cook?.expectedServings ?? recipe?.recipeServingsCount ?? 1)
  );
  const [cookedGrams, setCookedGrams] = useState(String(batch?.cookedGrams ?? ''));
  const [date, setDate] = useState(batch?.cookedOn ?? TODAY());
  const [note, setNote] = useState(batch?.note ?? cook?.note ?? '');
  const fixed = Boolean(batch?.yieldLocked || batch?.portions.length);
  const ratio = positiveNumber(multiplier);
  const count = positiveNumber(servings);
  const grams = positiveNumber(cookedGrams);
  const action =
    count && ratio && (!cookedGrams.trim() || grams) && (batch ? name.trim() : recipeId)
      ? () => {
          if (batch)
            return mealPrep.updateBatch(batch.id, {
              name: name.trim(),
              cookedOn: date,
              note: note.trim(),
              ...(fixed ? {} : { multiplier: ratio, servings: count, cookedGrams: grams }),
            });
          if (cook)
            return mealPrep.cookPlan(cook.id, {
              multiplier: ratio,
              servings: count,
              cookedGrams: grams,
              cookedOn: date,
              note: note.trim(),
            });
          return mealPrep.createBatch({
            recipeId,
            multiplier: ratio,
            servings: count,
            cookedGrams: grams,
            cookedOn: date,
            note: note.trim(),
          });
        }
      : undefined;

  return (
    <Form
      title={
        batch
          ? tr('editBatch', 'Edit batch')
          : cook
            ? tr('markCooked', 'Mark as cooked')
            : tr('trackBatch', 'Track a batch')
      }
      label={cook ? tr('createCookedBatch', 'Create cooked batch') : tr('saveBatch', 'Save batch')}
      sheet={!!batch || !!cook}
      action={action}
      after={onSaved}
      onClose={onClose}
      icon={Box}
    >
      {batch ? (
        <TextInput
          label={tr('batchName', 'Batch name')}
          value={name}
          onChangeText={setName}
          maxLength={160}
        />
      ) : picked || cook ? (
        <PrepCard
          title={picked?.name ?? cook?.name ?? ''}
          detail={
            picked?.recipeServingsCount
              ? tr('recipeMakes', 'One recipe makes {{amount}} servings.', {
                  amount: num(picked.recipeServingsCount),
                })
              : undefined
          }
          icon={CookingPot}
        />
      ) : null}
      {!batch && !cook && !recipe ? (
        <RecipePicker
          meals={meals}
          chosen={recipeId}
          onChange={(id) => {
            setRecipeId(id);
            const next = meals.find((meal) => meal.id === id);
            setServings(String(next?.recipeServingsCount ?? 1));
          }}
        />
      ) : null}
      <RecipeMultiplierField
        value={multiplier}
        onChange={setMultiplier}
        editable={!fixed}
      />
      {cook && ratio ? (
        <PrepCard title={tr('ingredientsPreview', 'Ingredients preview')} icon={Scale}>
          {cook.ingredients.map(({ name: ingredientName, grams: originalGrams }, index) => (
            <PrepCaption key={String(index)}>
              {num((originalGrams * ratio) / cook.multiplier)} g · {ingredientName}
            </PrepCaption>
          ))}
        </PrepCard>
      ) : null}
      <QuantityField
        label={tr('servingsMade', 'Servings it made')}
        value={servings}
        onChange={setServings}
        editable={!fixed}
      />
      <QuantityField
        label={tr('cookedGrams', 'Total cooked weight in grams (optional)')}
        value={cookedGrams}
        onChange={setCookedGrams}
        editable={!fixed}
      />
      <PrepDate
        label={tr('cookedOn', 'Cooked on')}
        date={date}
        onChange={setDate}
        maxDate={new Date()}
      />
      <OptionalNote value={note} onChange={setNote} />
      <PrepCaption>
        {fixed
          ? tr('yieldFixed', 'Yield stays fixed once a portion has been logged or discarded.')
          : grams && count
            ? tr(
                'gramsPerServing',
                '{{grams}} g per serving. Use grams only for an evenly mixed batch.',
                { grams: num(grams / count) }
              )
            : tr(
                'noBatchLog',
                'Creates prepared portions, not food diary entries. With no measured weight, you can log by serving.'
              )}
      </PrepCaption>
    </Form>
  );
}

export function PortionForm({
  batch,
  reservation,
  mode,
  initialDate,
  initialMealType,
  onSaved,
  onClose,
}: FormProps & {
  batch?: PrepBatch;
  reservation?: PrepReservation;
  mode: 'log' | 'discard' | 'close';
  initialDate?: Date;
  initialMealType?: MealType;
  onSaved: (operation: string) => void;
}) {
  const { tr, num } = usePrepText();
  const [unit, setUnit] = useState<'grams' | 'servings'>('servings');
  const possible = batch?.remaining ?? reservation?.servings ?? 1;
  const unassigned = batch?.unassigned ?? possible;
  const available =
    mode === 'close'
      ? possible
      : batch
        ? Math.min(possible, unassigned + (reservation?.servings ?? 0))
        : undefined;
  const [quantity, setQuantity] = useState(
    String(Math.min(reservation?.servings ?? 1, available ?? 1))
  );
  const [date, setDate] = useState(
    reservation?.date ?? (initialDate ? formatLocalCalendarDayIso(initialDate) : TODAY())
  );
  const [mealType, setMealType] = useState<MealType>(
    reservation?.mealType ?? initialMealType ?? 'lunch'
  );
  const [time, setTime] = useState(() => new Date());
  const [timeOpen, setTimeOpen] = useState(false);
  const [operationId] = useState(randomUUID);

  const gramsPerServing = batch?.cookedGrams && batch.cookedGrams / batch.servings;
  const amount = positiveNumber(quantity);
  const servings =
    amount &&
    (unit === 'grams' ? (gramsPerServing ? amount / gramsPerServing : undefined) : amount);
  const fits =
    servings !== undefined && (available === undefined || servings <= available + 0.000001);
  const action =
    mode === 'close' && batch
      ? () => mealPrep.closeBatch(batch.id, operationId)
      : amount && fits && (mode !== 'log' || date <= TODAY())
        ? () => {
            if (mode === 'discard' && batch)
              return mealPrep.discardPortion({
                batchId: batch.id,
                quantity: amount,
                unit,
                operationId,
              });
            if (mode === 'log' && reservation)
              return mealPrep.logReservation({
                reservationId: reservation.id,
                servings,
                date: parseLocalCalendarDate(date),
                mealType,
                consumedTime: time,
                operationId,
              });
            if (mode === 'log' && batch)
              return mealPrep.logPortion({
                batchId: batch.id,
                quantity: amount,
                unit,
                date: parseLocalCalendarDate(date),
                mealType,
                consumedTime: time,
                operationId,
              });
            return Promise.reject(new Error('Invalid portion action'));
          }
        : undefined;
  const title =
    mode === 'close'
      ? tr('closeBatch', 'Close batch')
      : mode === 'discard'
        ? tr('discardPortion', 'Discard portion')
        : tr('logPortion', 'Log portion');

  return (
    <Form
      title={title}
      label={title}
      action={action}
      after={() => onSaved(operationId)}
      onClose={onClose}
      icon={mode === 'log' ? Check : Trash2}
      destructive={mode !== 'log'}
      sheet
    >
      <PrepCard
        title={batch?.name ?? reservation?.name ?? ''}
        detail={
          batch
            ? tr('servingsLeft', '{{amount}} servings left', { amount: num(batch.remaining) })
            : tr('notLogged', 'Not logged')
        }
        icon={Box}
      />
      {mode === 'close' ? (
        <PrepCaption>
          {tr(
            'closeNotice',
            'This marks the rest of the batch as discarded. Previously logged food stays in your diary.'
          )}
        </PrepCaption>
      ) : (
        <>
          {gramsPerServing ? (
            <View className="flex-row flex-wrap gap-2">
              <Chip
                role="radio"
                label={tr('servings', 'Servings')}
                selected={unit === 'servings'}
                onPress={() => {
                  if (unit === 'grams') {
                    setQuantity(servings ? String(Number(servings.toFixed(5))) : '');
                    setUnit('servings');
                  }
                }}
              />
              <Chip
                role="radio"
                label={tr('grams', 'Grams')}
                selected={unit === 'grams'}
                onPress={() => {
                  if (unit === 'servings') {
                    setQuantity(
                      servings ? String(Number((servings * gramsPerServing).toFixed(5))) : ''
                    );
                    setUnit('grams');
                  }
                }}
              />
            </View>
          ) : null}
          <QuantityField
            label={
              unit === 'grams'
                ? tr('amountGrams', 'Portion (g)')
                : tr('amountServings', 'Portion (servings)')
            }
            value={quantity}
            onChange={setQuantity}
          />
          {batch && available !== undefined && available < possible ? (
            <PrepCaption>
              {tr(
                'availableServings',
                '{{amount}} servings available here. The rest are reserved.',
                { amount: num(available) }
              )}
            </PrepCaption>
          ) : null}
          {batch && servings !== undefined && fits ? (
            <PrepCaption>
              {tr('portionReturns', '{{amount}} servings will remain in the batch.', {
                amount: num(Math.max(0, possible - servings)),
              })}
            </PrepCaption>
          ) : null}
          {servings !== undefined && !fits ? (
            <PrepCaption>{tr('tooLarge', 'This is more than the available amount.')}</PrepCaption>
          ) : null}
        </>
      )}
      {mode === 'close' && batch && batch.unassigned < batch.remaining ? (
        <PrepCaption>
          {tr('closeReservations', 'This also releases scheduled portions from this batch.')}
        </PrepCaption>
      ) : null}
      {mode === 'log' ? (
        <>
          <PrepDate
            label={tr('eatenOn', 'Eaten on')}
            date={date}
            onChange={setDate}
            maxDate={new Date()}
          />
          <TimePickerInput selectedTime={time} onPress={() => setTimeOpen(true)} />
          {timeOpen ? (
            <TimePickerModal
              visible
              selectedTime={time}
              title={tr('consumedTime', 'Time eaten')}
              onClose={() => setTimeOpen(false)}
              onTimeSelect={(value) => {
                setTime(value);
                setTimeOpen(false);
              }}
            />
          ) : null}
          <PrepTitle>{tr('mealSlot', 'Meal')}</PrepTitle>
          <PrepMealTypes value={mealType} onChange={setMealType} />
          <PrepCaption>
            {tr('onlyLoggedIntake', 'Only this portion counts toward your intake.')}
          </PrepCaption>
        </>
      ) : mode === 'discard' ? (
        <PrepCaption>
          {tr('noDiaryChange', 'Discarding food does not change anything you logged.')}
        </PrepCaption>
      ) : null}
    </Form>
  );
}

export function CookForm({
  meals,
  recipe,
  cook,
  onClose,
  onSaved,
}: FormProps & {
  meals: Meal[];
  recipe?: Meal;
  cook?: PrepCook;
  onSaved: () => void;
}) {
  const { tr, num } = usePrepText();
  const [recipeId, setRecipeId] = useState(recipe?.id ?? cook?.recipeId ?? '');
  const [date, setDate] = useState(cook?.date ?? TODAY());
  const [multiplier, setMultiplier] = useState(String(cook?.multiplier ?? 1));
  const [servings, setServings] = useState(
    String(cook?.expectedServings ?? recipe?.recipeServingsCount ?? 1)
  );
  const [note, setNote] = useState(cook?.note ?? '');
  const lines = useIngredientsPreview(recipeId);
  const multiplierValue = positiveNumber(multiplier);
  const expectedServings = positiveNumber(servings);
  const action =
    recipeId && multiplierValue && expectedServings
      ? () =>
          mealPrep.saveCookPlan({
            id: cook?.id,
            recipeId,
            multiplier: multiplierValue,
            expectedServings,
            date,
            note: note.trim(),
          })
      : undefined;
  return (
    <Form
      title={cook ? tr('editCook', 'Edit cook plan') : tr('planCook', 'Plan to cook')}
      label={tr('saveCook', 'Save cook plan')}
      action={action}
      after={onSaved}
      onClose={onClose}
      icon={CookingPot}
    >
      {recipe ? (
        <PrepCard title={recipe.name} icon={CookingPot} />
      ) : (
        <RecipePicker
          meals={meals}
          chosen={recipeId}
          onChange={(id) => {
            setRecipeId(id);
            const next = meals.find((meal) => meal.id === id);
            setServings(String(next?.recipeServingsCount ?? 1));
          }}
        />
      )}
      <PrepDate label={tr('cookOn', 'Cook on')} date={date} onChange={setDate} />
      <RecipeMultiplierField value={multiplier} onChange={setMultiplier} />
      <QuantityField
        label={tr('expectedYield', 'Expected servings')}
        value={servings}
        onChange={setServings}
      />
      <OptionalNote value={note} onChange={setNote} />
      {lines.length && multiplierValue ? (
        <PrepCard title={tr('ingredientsPreview', 'Ingredients preview')} icon={Scale}>
          {lines.map(({ name, grams }, i) => (
            <PrepCaption key={String(i)}>
              {num(grams * multiplierValue)} g · {name}
            </PrepCaption>
          ))}
        </PrepCard>
      ) : null}
      <PrepCaption>
        {tr('cookNotBatch', 'This is a plan, not a cooked batch. Nothing is added to your diary.')}
      </PrepCaption>
    </Form>
  );
}

export function ReservationForm({
  batches,
  meals,
  selectedDate,
  reservation,
  onClose,
  onSaved,
}: FormProps & {
  batches: PrepBatch[];
  meals: Meal[];
  selectedDate: string;
  reservation?: PrepReservation;
  onSaved: () => void;
}) {
  const { tr, dateLabel, num } = usePrepText();
  const [source, setSource] = useState<'batch' | 'recipe'>(
    reservation?.recipeId && !reservation.batchId ? 'recipe' : batches.length ? 'batch' : 'recipe'
  );
  const [batchId, setBatchId] = useState(
    reservation?.batchId ?? (batches.length === 1 ? (batches[0]?.id ?? '') : '')
  );
  const [recipeId, setRecipeId] = useState(reservation?.recipeId ?? '');
  const [mealType, setMealType] = useState<MealType>(reservation?.mealType ?? 'lunch');
  const [amount, setAmount] = useState(String(reservation?.servings ?? 1));
  const [note, setNote] = useState(reservation?.note ?? '');
  const [baseDate, setBaseDate] = useState(reservation?.date ?? selectedDate);
  const [additional, setAdditional] = useState<string[]>([]);
  const dates = [baseDate, ...additional.filter((date) => date !== baseDate)].sort();
  const batch = batches.find((item) => item.id === batchId);
  const servings = positiveNumber(amount);
  const oldAllocation = reservation?.batchId === batchId ? (reservation?.servings ?? 0) : 0;
  const available = (batch?.unassigned ?? 0) + oldAllocation;
  const canSave =
    servings &&
    (source === 'batch' ? batch && servings * dates.length <= available + 0.000001 : recipeId);
  const action =
    canSave && servings
      ? () => {
          const params = {
            batchId: source === 'batch' ? batchId : undefined,
            recipeId: source === 'recipe' ? recipeId : undefined,
            mealType,
            servings,
            note: note.trim(),
          };
          return reservation
            ? mealPrep.saveReservation({ ...params, id: reservation.id, date: baseDate })
            : mealPrep.saveReservations(dates.map((date) => ({ ...params, date })));
        }
      : undefined;
  return (
    <Form
      title={
        reservation ? tr('editReservation', 'Move or replace meal') : tr('planMeal', 'Plan a meal')
      }
      label={reservation ? tr('savePlanChange', 'Save change') : tr('reserveMeals', 'Save to plan')}
      sheet
      action={action}
      after={onSaved}
      onClose={onClose}
      icon={CalendarDays}
    >
      <View className="flex-row flex-wrap gap-2">
        <Chip
          role="radio"
          label={tr('preparedBatch', 'Prepared batch')}
          selected={source === 'batch'}
          onPress={() => setSource('batch')}
        />
        <Chip
          role="radio"
          label={tr('savedRecipe', 'Saved recipe')}
          selected={source === 'recipe'}
          onPress={() => setSource('recipe')}
        />
      </View>
      {source === 'batch' ? (
        <View className="gap-2">
          <PrepTitle>{tr('chooseBatch', 'Choose a batch')}</PrepTitle>
          {batches.map((item) => (
            <Chip
              role="radio"
              key={item.id}
              label={`${item.name} · ${dateLabel(item.cookedOn)}`}
              selected={batchId === item.id}
              onPress={() => setBatchId(item.id)}
            />
          ))}
          {batches.length === 0 ? (
            <PrepCaption>
              {tr('nothingCooked', 'No available batches. Choose a saved recipe instead.')}
            </PrepCaption>
          ) : null}
          {batch ? (
            <PrepCaption>
              {tr('unassigned', '{{amount}} servings available to reserve.', {
                amount: num(available),
              })}
            </PrepCaption>
          ) : null}
        </View>
      ) : (
        <RecipePicker meals={meals} chosen={recipeId} onChange={setRecipeId} />
      )}
      <PrepDate
        label={tr('eatOn', 'Planned for')}
        date={baseDate}
        onChange={(value) => {
          setBaseDate(value);
          setAdditional([]);
        }}
      />
      {!reservation ? (
        <>
          <PrepTitle>{tr('repeatOptional', 'Repeat on other days (optional)')}</PrepTitle>
          <View className="flex-row flex-wrap gap-2">
            {Array.from({ length: 6 }, (_, index) =>
              formatLocalCalendarDayIso(
                localCalendarDayPlusDays(parseLocalCalendarDate(baseDate), index + 1)
              )
            ).map((date) => (
              <Chip
                key={date}
                label={dateLabel(date)}
                role="checkbox"
                selected={additional.includes(date)}
                onPress={() =>
                  setAdditional((prev) =>
                    prev.includes(date) ? prev.filter((value) => value !== date) : [...prev, date]
                  )
                }
              />
            ))}
          </View>
        </>
      ) : null}
      <PrepTitle>{tr('mealSlot', 'Meal')}</PrepTitle>
      <PrepMealTypes value={mealType} onChange={setMealType} />
      <QuantityField
        label={tr('servingsPerDay', 'Servings per day')}
        value={amount}
        onChange={setAmount}
      />
      <OptionalNote value={note} onChange={setNote} />
      <PrepCaption>
        {tr('plannedNotLogged', 'Planned food does not count toward your intake until you log it.')}
      </PrepCaption>
    </Form>
  );
}

export function ShoppingItemForm({
  item,
  onSaved,
  onClose,
}: FormProps & { item?: PrepShoppingItem; onSaved: () => void }) {
  const { tr } = usePrepText();
  const [name, setName] = useState(item?.name ?? '');
  const [amount, setAmount] = useState(String(item?.quantity ?? 1));
  const [unit, setUnit] = useState(item?.unit ?? 'g');
  const qty = positiveNumber(amount);
  const action =
    name.trim() && unit.trim() && qty
      ? () =>
          mealPrep.saveShoppingItem({
            ...item,
            name: name.trim(),
            unit: unit.trim(),
            quantity: qty,
          })
      : undefined;
  return (
    <Form
      title={item ? tr('editItem', 'Edit shopping item') : tr('addItem', 'Add shopping item')}
      label={tr('saveItem', 'Save item')}
      action={action}
      after={onSaved}
      onClose={onClose}
      icon={Plus}
    >
      <TextInput
        label={tr('itemName', 'Ingredient or item')}
        value={name}
        onChangeText={setName}
        maxLength={160}
      />
      <QuantityField label={tr('itemQuantity', 'Quantity')} value={amount} onChange={setAmount} />
      <TextInput
        label={tr('itemUnit', 'Unit')}
        value={unit}
        onChangeText={setUnit}
        maxLength={30}
      />
      {item?.manual ? (
        <TextButton
          label={tr('removeItem', 'Remove from list')}
          tone="danger"
          icon={Trash2}
          onPress={() => {
            void mealPrep
              .deleteShoppingItem(item.id)
              .then(onSaved)
              .catch((error) => console.warn('Could not remove shopping item', error));
          }}
        />
      ) : null}
    </Form>
  );
}

type MacroPreview = Awaited<ReturnType<typeof mealPrep.previewBudgets>>;

export function BudgetForm({
  selectedDate,
  sharesByDate,
  onClose,
  onSaved,
}: FormProps & {
  selectedDate: string;
  sharesByDate: Record<string, Partial<Record<MealType, number>>>;
  onSaved: () => void;
}) {
  const { tr, t, num } = usePrepText();
  const theme = useTheme();
  const { intuitiveEatingMode } = useSettings();
  const [date, setDate] = useState(selectedDate);
  const [fields, setFields] = useState<Record<string, string>>(() =>
    budgetFields(sharesByDate[selectedDate])
  );
  const [preview, setPreview] = useState<{ key: string; result: MacroPreview } | null>(null);
  const parsed = MEALS.map(
    (meal) =>
      [
        meal,
        fields[meal]?.trim()
          ? (positiveNumber(fields[meal]) ?? (fields[meal].trim() === '0' ? 0 : NaN))
          : 0,
      ] as const
  );
  const sum = parsed.reduce((total, [, value]) => total + value, 0);
  const valid = Number.isFinite(sum) && sum <= 100;
  const key = valid ? JSON.stringify({ date, shares: Object.fromEntries(parsed) }) : '';
  useEffect(() => {
    if (!key) return;
    let active = true;
    const timer = setTimeout(() => {
      void mealPrep
        .previewBudgets(JSON.parse(key))
        .then((result) => {
          if (active) setPreview({ key, result });
        })
        .catch(() => {
          if (active) setPreview(null);
        });
    }, 140);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key]);
  const current = preview?.key === key ? preview.result : undefined;
  const labels = getBudgetLabels(t);
  const action = valid
    ? () => mealPrep.saveBudgets({ date, shares: Object.fromEntries(parsed) })
    : undefined;

  return (
    <Form
      title={tr('mealBudgets', 'Meal budgets')}
      label={tr('saveBudgets', 'Save meal budgets')}
      action={action}
      after={onSaved}
      onClose={onClose}
      icon={Scale}
    >
      <PrepCaption>
        {tr(
          'budgetNotice',
          'Optional shares of your existing daily targets. This does not change your goals or food logs.'
        )}
      </PrepCaption>
      <PrepDate
        label={tr('budgetDate', 'Budget for')}
        date={date}
        onChange={(day) => {
          setDate(day);
          setFields(budgetFields(sharesByDate[day]));
        }}
      />
      <TextButton
        label={tr('splitEvenly', 'Split evenly across main meals')}
        onPress={() =>
          setFields({ breakfast: '33', lunch: '33', dinner: '34', snack: '', other: '' })
        }
      />
      {MEALS.map((meal) => {
        const allocation = current?.allocations[meal];
        return (
          <View key={meal} className="gap-1">
            <QuantityField
              label={`${labels[meal]} (%)`}
              value={fields[meal] ?? ''}
              onChange={(value) => setFields((prev) => ({ ...prev, [meal]: value }))}
            />
            {allocation && !intuitiveEatingMode ? (
              <PrepCaption>
                {tr(
                  'macroEstimate',
                  '{{calories}} kcal · {{p}} g protein · {{c}} g carbs · {{f}} g fat · {{fiber}} g fiber',
                  {
                    calories: num(allocation.calories),
                    p: num(allocation.protein),
                    c: num(allocation.carbs),
                    f: num(allocation.fat),
                    fiber: num(allocation.fiber),
                  }
                )}
              </PrepCaption>
            ) : null}
          </View>
        );
      })}
      {valid ? (
        <PrepCard
          title={tr('unallocated', '{{percent}}% unallocated', { percent: num(100 - sum) })}
          icon={Scale}
        >
          {current?.unallocated && !intuitiveEatingMode ? (
            <PrepCaption>
              {tr(
                'macroEstimate',
                '{{calories}} kcal · {{p}} g protein · {{c}} g carbs · {{f}} g fat · {{fiber}} g fiber',
                {
                  calories: num(current.unallocated.calories),
                  p: num(current.unallocated.protein),
                  c: num(current.unallocated.carbs),
                  f: num(current.unallocated.fat),
                  fiber: num(current.unallocated.fiber),
                }
              )}
            </PrepCaption>
          ) : current && !current.targets ? (
            <PrepCaption>
              {tr('noTargets', 'Set daily nutrition targets to see amounts.')}
            </PrepCaption>
          ) : null}
        </PrepCard>
      ) : (
        <Text accessibilityRole="alert" style={{ color: theme.colors.status.error }}>
          {tr('budgetOver', 'Enter valid shares that add up to 100% or less.')}
        </Text>
      )}
    </Form>
  );
}

function budgetFields(shares?: Partial<Record<MealType, number>>) {
  return Object.fromEntries(
    MEALS.map((meal) => [meal, shares?.[meal] === undefined ? '' : String(shares[meal])])
  );
}

function getBudgetLabels(t: ReturnType<typeof usePrepText>['t']): Record<MealType, string> {
  return {
    breakfast: t('food.meals.breakfast'),
    lunch: t('food.meals.lunch'),
    dinner: t('food.meals.dinner'),
    snack: t('food.meals.snacks'),
    other: t('food.meals.other'),
  };
}
