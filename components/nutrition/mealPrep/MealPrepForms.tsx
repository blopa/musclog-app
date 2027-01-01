import { randomUUID } from 'expo-crypto';
import { Box, CalendarDays, Check, CookingPot, Plus, Scale, Trash2 } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { Chip } from 'platework/src/components/Chip';
import { ChipScroller } from 'platework/src/components/ChipScroller';
import type { SelectorOption } from 'platework/src/components/OptionsMultiSelector/utils';
import { OptionsSelector } from 'platework/src/components/OptionsSelector';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { TextButton } from 'platework/src/components/TextButton';
import { TextInput } from 'platework/src/components/TextInput';
import { type ReactNode, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { TimePickerModal } from '@/components/modals/TimePickerModal';
import { DiaryLogFields } from '@/components/nutrition/DiaryLogFields';
import type { MealType } from '@/database/models';
import type Meal from '@/database/models/Meal';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';
import {
  formatLocalCalendarDayIso,
  localCalendarDayDate,
  parseLocalCalendarDate,
} from '@/utils/calendarDate';
import { foodToday } from '@/utils/foodDay';
import { distributeMealPrepBudget } from '@/utils/mealPrepBudgetAllocation';
import {
  defaultShoppingUnit,
  isBulkyShoppingUnit,
  normalizeShoppingUnit,
  SHOPPING_UNIT_LABEL_KEYS,
  type ShoppingUnit,
  shoppingUnitsFor,
} from '@/utils/shoppingUnits';

import { BudgetSummary } from './BudgetSummary';
import { IngredientsPreview, NoteField, QuantityStepper, RecipeField } from './MealPrepFields';
import {
  MEALS,
  type PrepBatch,
  type PrepCook,
  PrepDate,
  PrepItemCard,
  PrepMealTypes,
  PrepNote,
  type PrepReservation,
  type PrepShoppingItem,
  shiftDay,
  TODAY,
  useIngredientsPreview,
  usePrepFormat,
} from './mealPrepUi';

export type PrepTab = 'plan' | 'batches' | 'cooks' | 'shopping';

type FormProps = {
  onClose: () => void;
};

const EPSILON = 0.000001;
const round2 = (value: number) => Math.round(value * 100) / 100;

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
}: FormProps & {
  action?: () => Promise<unknown>;
  after?: () => void;
  title: string;
  label: string;
  children: ReactNode;
  icon?: typeof Check;
  destructive?: boolean;
  sheet?: boolean;
}) {
  const { t } = usePrepFormat();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const writing = useRef(false);

  const submit = async () => {
    if (!action || writing.current) {
      return;
    }

    writing.current = true;
    setBusy(true);
    setError(false);
    try {
      await action();
      (after ?? onClose)();
    } catch (failure) {
      console.warn('Meal Prep action failed', failure);
      setError(true);
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };

  const footer = (
    <View className="gap-2">
      {error ? <PrepNote tone="error">{t('meals.prep.saveError')}</PrepNote> : null}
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
        <View className="gap-5">{children}</View>
      </BottomPopUp>
    );
  }

  return (
    <FullScreenModal visible title={title} onClose={onClose} closable={!busy} footer={footer}>
      <View className="gap-5 px-4 pb-8 pt-5">{children}</View>
    </FullScreenModal>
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
  const { t, servings: servingsText } = usePrepFormat();
  const mass = useFoodMass();
  const { units } = useSettings();
  const [recipeId, setRecipeId] = useState(recipe?.id ?? cook?.recipeId ?? batch?.recipeId ?? '');
  const picked = meals.find((meal) => meal.id === recipeId) ?? recipe;
  const [name, setName] = useState(batch?.name ?? '');
  const [multiplier, setMultiplier] = useState(batch?.multiplier ?? cook?.multiplier ?? 1);
  const [servingsOverride, setServingsOverride] = useState<number | undefined>(
    batch?.servings ?? cook?.expectedServings
  );
  const [gramsOverride, setGramsOverride] = useState<number | undefined>(batch?.cookedGrams);
  const [date, setDate] = useState(batch?.cookedOn ?? TODAY());
  const [note, setNote] = useState(batch?.note ?? cook?.note ?? '');
  const fixed = Boolean(batch?.yieldLocked || batch?.portions.length);
  const lines = useIngredientsPreview(batch || cook ? undefined : recipeId);
  const fixedLines = batch?.ingredients ?? cook?.ingredients ?? [];
  const baseMultiplier = batch?.multiplier ?? cook?.multiplier ?? 1;
  const ingredientLines = batch || cook ? fixedLines : lines;
  const rawGrams = ingredientLines.reduce((sum, line) => sum + line.grams, 0) / baseMultiplier;
  const perRecipe = batch
    ? batch.servings / batch.multiplier
    : cook
      ? cook.expectedServings / cook.multiplier
      : (picked?.recipeServingsCount ?? 1);
  const servings = servingsOverride ?? round2(perRecipe * multiplier);
  const estimatedGrams = Math.round(rawGrams * multiplier);
  const grams = gramsOverride ?? estimatedGrams;
  const canWeigh = estimatedGrams > 0 || Boolean(batch?.cookedGrams);
  const cookedGrams = canWeigh && gramsOverride !== undefined && grams > 0 ? grams : undefined;
  const ready = Boolean(batch ? name.trim() : recipeId);
  const action = ready
    ? () => {
        if (batch) {
          return mealPrep.updateBatch(batch.id, {
            name: name.trim(),
            cookedOn: date,
            note: note.trim(),
            ...(fixed ? {} : { multiplier, servings, cookedGrams }),
          });
        }

        if (cook) {
          return mealPrep.cookPlan(cook.id, {
            multiplier,
            servings,
            cookedGrams,
            cookedOn: date,
            note: note.trim(),
          });
        }

        return mealPrep.createBatch({
          recipeId,
          multiplier,
          servings,
          cookedGrams,
          cookedOn: date,
          note: note.trim(),
        });
      }
    : undefined;

  return (
    <Form
      title={
        batch
          ? t('meals.prep.editBatch')
          : cook
            ? t('meals.prep.markCooked')
            : t('meals.prep.trackBatch')
      }
      label={cook ? t('meals.prep.createCookedBatch') : t('meals.prep.saveBatch')}
      sheet={!!batch || !!cook}
      action={action}
      after={onSaved}
      onClose={onClose}
      icon={Box}
    >
      {batch ? (
        <TextInput
          label={t('meals.prep.batchName')}
          value={name}
          onChangeText={setName}
          maxLength={160}
        />
      ) : (
        <RecipeField
          meals={meals}
          recipeId={recipeId}
          locked={Boolean(recipe || cook)}
          onChange={(id) => {
            setRecipeId(id);
            setServingsOverride(undefined);
          }}
        />
      )}
      {fixed ? (
        <PrepNote>
          {t('meals.prep.yieldFixedSummary', {
            servings: servingsText(batch?.servings ?? servings),
          })}
        </PrepNote>
      ) : (
        <>
          <View className="gap-1">
            <QuantityStepper
              label={t('meals.prep.recipeMultiplier')}
              value={multiplier}
              step={0.5}
              min={0.25}
              unit="×"
              onChange={(next) => {
                setMultiplier(next);
                setServingsOverride(undefined);
              }}
            />
            <PrepNote>{t('meals.prep.recipeMultiplierHelp')}</PrepNote>
          </View>
          <QuantityStepper
            label={t('meals.prep.servingsMade')}
            value={servings}
            step={1}
            min={0.5}
            onChange={setServingsOverride}
          />
          {canWeigh ? (
            <View className="gap-1">
              <QuantityStepper
                label={t('meals.prep.cookedGrams', { unit: mass.unitLabel })}
                value={Math.round(mass.toDisplay(grams) * 10) / 10}
                step={units === 'imperial' ? 0.5 : 50}
                min={1}
                maxFractionDigits={mass.fractionDigits}
                unit={mass.unitLabel}
                onChange={(entered) => setGramsOverride(mass.gramsAfterEdit(grams, entered))}
              />
              <PrepNote>
                {t('meals.prep.gramsPerServing', {
                  amount: mass.formatMass(grams / servings),
                })}
              </PrepNote>
            </View>
          ) : null}
        </>
      )}
      <PrepDate
        label={t('meals.prep.cookedOn')}
        date={date}
        onChange={setDate}
        maxDate={foodToday()}
      />
      <NoteField value={note} onChange={setNote} />
      {cook ? (
        <IngredientsPreview lines={ingredientLines} factor={multiplier / baseMultiplier} />
      ) : null}
      {!batch ? <PrepNote>{t('meals.prep.noBatchLog')}</PrepNote> : null}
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
  const { t, servings: servingsText } = usePrepFormat();
  const mass = useFoodMass();
  const { units } = useSettings();
  const [unit, setUnit] = useState<'servings' | 'grams'>('servings');
  const possible = batch?.remaining ?? reservation?.servings ?? 1;
  const unassigned = batch?.unassigned ?? possible;
  const available =
    mode === 'close'
      ? possible
      : batch
        ? Math.min(possible, unassigned + (reservation?.servings ?? 0))
        : undefined;
  const [servings, setServings] = useState(
    Math.min(reservation?.servings ?? 1, available ?? reservation?.servings ?? 1)
  );
  const [date, setDate] = useState(
    reservation?.date ?? (initialDate ? formatLocalCalendarDayIso(initialDate) : TODAY())
  );
  const [mealType, setMealType] = useState<MealType>(
    reservation?.mealType ?? initialMealType ?? 'lunch'
  );
  const [time, setTime] = useState(() => new Date());
  const [activePicker, setActivePicker] = useState<'date' | 'time' | null>(null);
  const [operationId] = useState(randomUUID);

  const gramsPerServing = batch?.cookedGrams ? batch.cookedGrams / batch.servings : undefined;
  const fits = available === undefined || servings <= available + EPSILON;
  const action =
    mode === 'close' && batch
      ? () => mealPrep.closeBatch(batch.id, operationId)
      : servings > 0 && fits && (mode !== 'log' || date <= TODAY())
        ? () => {
            if (mode === 'discard' && batch) {
              return mealPrep.discardPortion({
                batchId: batch.id,
                quantity: servings,
                unit: 'servings',
                operationId,
              });
            }

            if (mode === 'log' && reservation) {
              return mealPrep.logReservation({
                reservationId: reservation.id,
                servings,
                date: parseLocalCalendarDate(date),
                mealType,
                consumedTime: time,
                operationId,
              });
            }

            if (mode === 'log' && batch) {
              return mealPrep.logPortion({
                batchId: batch.id,
                quantity: servings,
                unit: 'servings',
                date: parseLocalCalendarDate(date),
                mealType,
                consumedTime: time,
                operationId,
              });
            }

            return Promise.reject(new Error('Invalid portion action'));
          }
        : undefined;
  const title =
    mode === 'close'
      ? t('meals.prep.closeBatch')
      : mode === 'discard'
        ? t('meals.prep.discardPortion')
        : t('meals.prep.logPortion');
  const max = available ?? 100;
  const amountControls =
    mode === 'close' ? null : (
      <View className="gap-5">
        {gramsPerServing ? (
          <SegmentedControl
            variant="pill"
            value={unit}
            onValueChange={(value) => setUnit(value as 'servings' | 'grams')}
            options={[
              { value: 'servings', label: t('meals.prep.servings') },
              { value: 'grams', label: t('meals.prep.grams') },
            ]}
          />
        ) : null}
        {unit === 'grams' && gramsPerServing ? (
          <QuantityStepper
            label={t('meals.prep.amountGrams', { unit: mass.unitLabel })}
            value={Math.round(mass.toDisplay(servings * gramsPerServing) * 10) / 10}
            step={units === 'imperial' ? 0.5 : 10}
            min={0.1}
            max={Math.round(mass.toDisplay(max * gramsPerServing) * 10) / 10}
            unit={mass.unitLabel}
            maxFractionDigits={mass.fractionDigits}
            onChange={(entered) => setServings(mass.fromDisplay(entered) / gramsPerServing)}
          />
        ) : (
          <QuantityStepper
            label={t('meals.prep.amountServings')}
            value={round2(servings)}
            step={0.25}
            min={0.25}
            max={max}
            onChange={setServings}
          />
        )}
        {batch && available !== undefined && available < possible ? (
          <PrepNote>
            {t('meals.prep.availableServings', { servings: servingsText(available) })}
          </PrepNote>
        ) : null}
        {batch && fits ? (
          <PrepNote>
            {t('meals.prep.portionReturns', {
              servings: servingsText(Math.max(0, round2(possible - servings))),
            })}
          </PrepNote>
        ) : null}
        {!fits ? <PrepNote tone="error">{t('meals.prep.tooLarge')}</PrepNote> : null}
      </View>
    );

  let activePickerModal: ReactNode = null;
  if (activePicker === 'date') {
    activePickerModal = (
      <DatePickerModal
        today={foodToday()}
        visible
        selectedDate={parseLocalCalendarDate(date)}
        maxDate={foodToday()}
        onDateSelect={(picked) => {
          setDate(formatLocalCalendarDayIso(localCalendarDayDate(picked)));
          setActivePicker(null);
        }}
        onClose={() => setActivePicker(null)}
      />
    );
  } else if (activePicker === 'time') {
    activePickerModal = (
      <TimePickerModal
        visible
        selectedTime={time}
        title={t('meals.prep.consumedTime')}
        onClose={() => setActivePicker(null)}
        onTimeSelect={(value) => {
          setTime(value);
          setActivePicker(null);
        }}
      />
    );
  }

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
      <PrepItemCard
        icon={Box}
        title={batch?.name ?? reservation?.name ?? ''}
        subtitle={
          batch
            ? t('meals.prep.servingsLeft', { servings: servingsText(batch.remaining) })
            : t('meals.prep.notLogged')
        }
      />
      {mode === 'close' ? (
        <>
          <PrepNote>{t('meals.prep.closeNotice')}</PrepNote>
          {batch && batch.unassigned < batch.remaining ? (
            <PrepNote>{t('meals.prep.closeReservations')}</PrepNote>
          ) : null}
        </>
      ) : null}
      {mode === 'discard' ? (
        <>
          {amountControls}
          <PrepNote>{t('meals.prep.noDiaryChange')}</PrepNote>
        </>
      ) : null}
      {mode === 'log' ? (
        <>
          <DiaryLogFields
            amount={amountControls}
            mealType={mealType}
            onMealTypeChange={setMealType}
            mealTypeLabel={t('meals.prep.mealSlot')}
            date={parseLocalCalendarDate(date)}
            onPressDate={() => setActivePicker('date')}
            dateLabel={t('meals.prep.eatenOn')}
            time={time}
            onPressTime={() => setActivePicker('time')}
            pickerVariant="default"
          />
          <PrepNote>{t('meals.prep.onlyLoggedIntake')}</PrepNote>
          {activePickerModal}
        </>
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
  const { t } = usePrepFormat();
  const [recipeId, setRecipeId] = useState(recipe?.id ?? cook?.recipeId ?? '');
  const picked = meals.find((meal) => meal.id === recipeId) ?? recipe;
  const [date, setDate] = useState(cook?.date ?? TODAY());
  const [multiplier, setMultiplier] = useState(cook?.multiplier ?? 1);
  const [servingsOverride, setServingsOverride] = useState<number | undefined>(
    cook?.expectedServings
  );
  const [note, setNote] = useState(cook?.note ?? '');
  const lines = useIngredientsPreview(recipeId);
  const perRecipe = cook
    ? cook.expectedServings / cook.multiplier
    : (picked?.recipeServingsCount ?? 1);
  const servings = servingsOverride ?? round2(perRecipe * multiplier);
  const action = recipeId
    ? () =>
        mealPrep.saveCookPlan({
          id: cook?.id,
          recipeId,
          multiplier,
          expectedServings: servings,
          date,
          note: note.trim(),
        })
    : undefined;
  return (
    <Form
      title={cook ? t('meals.prep.editCook') : t('meals.prep.planCook')}
      label={t('meals.prep.saveCook')}
      action={action}
      after={onSaved}
      onClose={onClose}
      icon={CookingPot}
    >
      <RecipeField
        meals={meals}
        recipeId={recipeId}
        locked={Boolean(recipe)}
        onChange={(id) => {
          setRecipeId(id);
          setServingsOverride(undefined);
        }}
      />
      <PrepDate label={t('meals.prep.cookOn')} date={date} onChange={setDate} />
      <View className="gap-1">
        <QuantityStepper
          label={t('meals.prep.recipeMultiplier')}
          value={multiplier}
          step={0.5}
          min={0.25}
          unit="×"
          onChange={(next) => {
            setMultiplier(next);
            setServingsOverride(undefined);
          }}
        />
        <PrepNote>{t('meals.prep.recipeMultiplierHelp')}</PrepNote>
      </View>
      <QuantityStepper
        label={t('meals.prep.expectedYield')}
        value={servings}
        step={1}
        min={0.5}
        onChange={setServingsOverride}
      />
      <NoteField value={note} onChange={setNote} />
      <IngredientsPreview lines={lines} factor={multiplier} />
      <PrepNote>{t('meals.prep.cookNotBatch')}</PrepNote>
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
  const { t, dateLabel, dayLabel, servings: servingsText } = usePrepFormat();
  const theme = useTheme();
  const [source, setSource] = useState<'batch' | 'recipe'>(
    reservation?.recipeId && !reservation.batchId ? 'recipe' : batches.length ? 'batch' : 'recipe'
  );
  const [batchId, setBatchId] = useState(
    reservation?.batchId ?? (batches.length === 1 ? (batches[0]?.id ?? '') : '')
  );
  const [recipeId, setRecipeId] = useState(reservation?.recipeId ?? '');
  const [mealType, setMealType] = useState<MealType>(reservation?.mealType ?? 'lunch');
  const [servings, setServings] = useState(reservation?.servings ?? 1);
  const [note, setNote] = useState(reservation?.note ?? '');
  const [baseDate, setBaseDate] = useState(reservation?.date ?? selectedDate);
  const [additional, setAdditional] = useState<string[]>([]);
  const dates = [baseDate, ...additional.filter((date) => date !== baseDate)].sort();
  const batch = batches.find((item) => item.id === batchId);
  const oldAllocation = reservation?.batchId === batchId ? (reservation?.servings ?? 0) : 0;
  const available = (batch?.unassigned ?? 0) + oldAllocation;
  const needed = servings * dates.length;
  const overBooked = source === 'batch' && Boolean(batch) && needed > available + EPSILON;
  const canSave = source === 'batch' ? Boolean(batch) && !overBooked : Boolean(recipeId);
  const action = canSave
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
  const batchOptions: SelectorOption<string>[] = batches.map((item) => ({
    id: item.id,
    label: item.name,
    description: t('meals.prep.batchOption', {
      date: dateLabel(item.cookedOn),
      servings: servingsText(item.unassigned),
    }),
    icon: Box,
    iconBgColor: theme.colors.tint.primary10,
    iconColor: theme.colors.accent.primary,
  }));

  return (
    <Form
      title={reservation ? t('meals.prep.editReservation') : t('meals.prep.planMeal')}
      label={reservation ? t('meals.prep.savePlanChange') : t('meals.prep.reserveMeals')}
      action={action}
      after={onSaved}
      onClose={onClose}
      icon={CalendarDays}
    >
      <PrepDate
        label={t('meals.prep.eatOn')}
        date={baseDate}
        onChange={(value) => {
          setBaseDate(value);
          setAdditional([]);
        }}
      />
      {!reservation ? (
        <View className="gap-2">
          <SectionLabel>{t('meals.prep.repeatOptional')}</SectionLabel>
          <View className="flex-row flex-wrap gap-2">
            {Array.from({ length: 6 }, (_, index) => shiftDay(baseDate, index + 1)).map((date) => (
              <Chip
                key={date}
                label={dayLabel(date)}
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
        </View>
      ) : null}
      <PrepMealTypes value={mealType} onChange={setMealType} />
      <View className="gap-3">
        <SectionLabel>{t('meals.prep.mealSource')}</SectionLabel>
        <SegmentedControl
          variant="pill"
          value={source}
          onValueChange={(value) => setSource(value as 'batch' | 'recipe')}
          options={[
            { value: 'batch', label: t('meals.prep.preparedBatch') },
            { value: 'recipe', label: t('meals.prep.savedRecipe') },
          ]}
        />
        {source === 'batch' ? (
          batches.length > 0 ? (
            <OptionsSelector
              title=""
              options={batchOptions}
              selectedId={batchId || undefined}
              onSelect={setBatchId}
            />
          ) : (
            <PrepNote>{t('meals.prep.nothingCooked')}</PrepNote>
          )
        ) : (
          <RecipeField meals={meals} recipeId={recipeId} onChange={setRecipeId} />
        )}
      </View>
      <QuantityStepper
        label={t('meals.prep.servingsPerDay')}
        value={servings}
        step={0.5}
        min={0.25}
        onChange={setServings}
      />
      {source === 'batch' && batch ? (
        <PrepNote tone={overBooked ? 'error' : 'muted'}>
          {overBooked
            ? t('meals.prep.overBooked', {
                needed: servingsText(needed),
                available: servingsText(available),
              })
            : t('meals.prep.unassigned', { servings: servingsText(available) })}
        </PrepNote>
      ) : null}
      <NoteField value={note} onChange={setNote} />
      <PrepNote>{t('meals.prep.plannedNotLogged')}</PrepNote>
    </Form>
  );
}

export function ShoppingItemForm({
  item,
  onSaved,
  onClose,
}: FormProps & { item?: PrepShoppingItem; onSaved: () => void }) {
  const { t } = usePrepFormat();
  const { units } = useSettings();
  const [name, setName] = useState(item?.name ?? '');
  const [quantity, setQuantity] = useState(item?.quantity ?? 1);
  const [unit, setUnit] = useState<ShoppingUnit>(
    () => normalizeShoppingUnit(item?.unit) ?? defaultShoppingUnit(units)
  );
  const bulky = isBulkyShoppingUnit(unit);
  const unitChoices = shoppingUnitsFor(units, unit);
  const action =
    name.trim() && quantity > 0
      ? () =>
          mealPrep.saveShoppingItem({
            ...item,
            name: name.trim(),
            unit,
            quantity,
          })
      : undefined;
  return (
    <Form
      title={item ? t('meals.prep.editItem') : t('meals.prep.addItem')}
      label={t('meals.prep.saveItem')}
      action={action}
      after={onSaved}
      onClose={onClose}
      icon={Plus}
    >
      <TextInput
        label={t('meals.prep.itemName')}
        value={name}
        onChangeText={setName}
        maxLength={160}
      />
      <QuantityStepper
        label={t('meals.prep.itemQuantity')}
        value={quantity}
        step={bulky ? 50 : 1}
        min={bulky ? 1 : 0.25}
        onChange={setQuantity}
      />
      <View className="gap-2">
        <SectionLabel>{t('meals.prep.itemUnit')}</SectionLabel>
        <ChipScroller accessibilityRole="radiogroup" accessibilityLabel={t('meals.prep.itemUnit')}>
          {unitChoices.map((choice) => (
            <Chip
              key={choice}
              label={t(SHOPPING_UNIT_LABEL_KEYS[choice])}
              selected={choice === unit}
              onPress={() => setUnit(choice)}
              testID={`shopping-unit-${choice}`}
            />
          ))}
        </ChipScroller>
      </View>
      {item?.manual ? (
        <TextButton
          label={t('meals.prep.removeItem')}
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
type Shares = Record<MealType, number>;

const EVEN_SPLIT: Shares = { breakfast: 30, lunch: 35, dinner: 35, snack: 0, other: 0 };

function sharesFrom(shares?: Partial<Record<MealType, number>>): Shares {
  return Object.fromEntries(MEALS.map((meal) => [meal, shares?.[meal] ?? 0])) as Shares;
}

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
  const { t, num, mealOption } = usePrepFormat();
  const intake = useIntakeMask();
  const [date, setDate] = useState(selectedDate);
  const [shares, setShares] = useState<Shares>(() => sharesFrom(sharesByDate[selectedDate]));
  const sum = MEALS.reduce((total, meal) => total + shares[meal], 0);
  const valid = sum <= 100;
  // The target depends on the date, not the draft. Recompute shares synchronously so edits
  // never clear the estimates or briefly show the result of an earlier edit.
  const { value: targets } = useKeyedAsync(
    date,
    async (day) => (await mealPrep.previewBudgets({ date: day, shares: {} })).targets,
    undefined as MacroPreview['targets'] | undefined,
    { scope: 'MealPrep.budgetTargets' }
  );
  const current = useMemo(
    () => (valid && targets ? distributeMealPrepBudget({ date, shares }, targets) : undefined),
    [date, shares, targets, valid]
  );
  const action = valid ? () => mealPrep.saveBudgets({ date, shares }) : undefined;
  const macros = (values: NonNullable<MacroPreview['unallocated']>) =>
    t('meals.prep.macroEstimate', {
      calories: num(values.calories),
      p: num(values.protein),
      c: num(values.carbs),
      f: num(values.fat),
      fiber: num(values.fiber),
    });

  return (
    <Form
      title={t('meals.prep.mealBudgets')}
      label={t('meals.prep.saveBudgets')}
      action={action}
      after={onSaved}
      onClose={onClose}
      icon={Scale}
    >
      <PrepNote>{t('meals.prep.budgetNotice')}</PrepNote>
      <PrepDate
        label={t('meals.prep.budgetDate')}
        date={date}
        onChange={(day) => {
          setDate(day);
          setShares(sharesFrom(sharesByDate[day]));
        }}
      />
      <BudgetSummary sum={sum} current={current} />
      {!valid ? <PrepNote tone="error">{t('meals.prep.budgetOver')}</PrepNote> : null}
      {targets === null && !intake.isHidden ? (
        <PrepNote>{t('meals.prep.noTargets')}</PrepNote>
      ) : null}
      <Button
        label={t('meals.prep.splitEvenly')}
        variant="secondary"
        width="full"
        onPress={() => setShares(EVEN_SPLIT)}
      />
      {MEALS.map((meal) => {
        const allocation = current?.allocations[meal];
        return (
          <View key={meal} className="gap-1">
            <QuantityStepper
              label={mealOption(meal).label}
              value={shares[meal]}
              step={5}
              min={0}
              max={100}
              unit="%"
              maxFractionDigits={0}
              onChange={(value) => setShares((prev) => ({ ...prev, [meal]: value }))}
            />
            {allocation && shares[meal] > 0 && !intake.isHidden ? (
              <PrepNote>{macros(allocation)}</PrepNote>
            ) : null}
          </View>
        );
      })}
    </Form>
  );
}
