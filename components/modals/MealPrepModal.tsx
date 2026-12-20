import {
  Box,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CookingPot,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  Pencil,
  Plus,
  Scale,
  ShoppingCart,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { ExternalMealPlanModal } from '@/components/modals/ExternalMealPlanModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { getMealTypeOptions } from '@/components/nutrition/mealTypeOptions';
import {
  BatchForm,
  BudgetForm,
  CookForm,
  PortionForm,
  type PrepTab,
  ReservationForm,
  ShoppingItemForm,
} from '@/components/nutrition/mealPrep/MealPrepForms';
import { MealPrepNavigationRow } from '@/components/nutrition/mealPrep/MealPrepNavigation';
import { MealPrepSuggestions } from '@/components/nutrition/mealPrep/MealPrepSuggestions';
import {
  PrepCaption,
  PrepCard,
  PrepDate,
  type PrepShoppingItem,
  PrepTitle,
  TODAY,
  useMealPrepState,
  usePrepText,
} from '@/components/nutrition/mealPrep/mealPrepUi';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { TextButton } from '@/components/theme/TextButton';
import { useSnackbar } from '@/context/SnackbarContext';
import type { MealType } from '@/database/models';
import type Meal from '@/database/models/Meal';
import { type UseMealsResultBasic, useMeals } from '@/hooks/useMeals';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';
import {
  formatLocalCalendarDayIso,
  localCalendarDayPlusDays,
  parseLocalCalendarDate,
} from '@/utils/calendarDate';
import { showUndoSnackbar } from '@/utils/undoSnackbar';

export type PrepEntry =
  | { kind: 'batch'; recipe?: Meal; batchId?: string; cookId?: string }
  | { kind: 'cook'; recipe?: Meal; cookId?: string }
  | { kind: 'portion'; batchId?: string; reservationId?: string; mode: 'log' | 'discard' | 'close' }
  | { kind: 'reservation'; reservationId?: string }
  | { kind: 'shopping'; item?: PrepShoppingItem }
  | { kind: 'suggest' }
  | { kind: 'budget' }
  | { kind: 'import' };

type PrepScreen = 'hub' | Exclude<PrepTab, 'history'>;

type Confirm = { type: 'cancelCook' | 'skip'; id: string };

type Props = {
  onClose: () => void;
  initialEntry?: PrepEntry;
  initialTab?: PrepScreen;
  initialDate?: Date;
  initialMealType?: MealType;
  onDiaryChanged?: () => void;
};

export function MealPrepModal({
  onClose,
  initialEntry,
  initialTab = initialEntry?.kind === 'cook' ? 'cooks' : 'batches',
  initialDate,
  initialMealType,
  onDiaryChanged,
}: Props) {
  const { tr, t, dateLabel, num } = usePrepText();
  const theme = useTheme();
  const { showSnackbar } = useSnackbar();
  const { state, loading, failed, reload } = useMealPrepState();
  const { meals, refresh: reloadMeals } = useMeals({
    getAll: true,
    mode: 'list',
  }) as UseMealsResultBasic;
  const [screens, setScreens] = useState<PrepScreen[]>([initialTab]);
  const screen = screens[screens.length - 1];
  const [batchFilter, setBatchFilter] = useState<'batches' | 'history'>('batches');
  const scrollViewRef = useRef<KeyboardAwareScrollViewRef>(null);
  const scrollToTop = () => scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  const navigate = (next: PrepScreen) => {
    scrollToTop();
    setScreens((previous) => [...previous, next]);
  };
  const goBack = () => {
    if (screens.length === 1) {
      onClose();
    } else {
      scrollToTop();
      setScreens((previous) => previous.slice(0, -1));
    }
  };
  const [entry, setEntry] = useState<PrepEntry | undefined>(initialEntry);
  const [selectedDate, setSelectedDate] = useState(() =>
    initialDate ? formatLocalCalendarDayIso(initialDate) : TODAY()
  );
  const [confirm, setConfirm] = useState<Confirm>();
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [planningBusy, setPlanningBusy] = useState(false);
  const planningEnabled = state.planningEnabled !== false;
  const [loadedShopping, setLoadedShopping] = useState<{
    key: string;
    items: PrepShoppingItem[];
    failed: boolean;
  }>();
  const [selectedCooks, setSelectedCooks] = useState<string[] | null>(null);
  const [shoppingCycle, setShoppingCycle] = useState(0);
  const shoppingBusy = useRef(new Set<string>());

  const activeCooks = state.cookPlans
    .filter((cook) => cook.status === 'planned')
    .sort((a, b) => a.date.localeCompare(b.date));
  const activeBatches = state.batches.filter((batch) => !batch.closed && batch.remaining > 0);
  const finishedBatches = state.batches.filter((batch) => batch.closed || batch.remaining <= 0);
  const activePlans = state.reservations.filter((item) => item.status === 'planned');
  const endDate = formatLocalCalendarDayIso(
    localCalendarDayPlusDays(parseLocalCalendarDate(selectedDate), 6)
  );
  const weekPlans = activePlans
    .filter((item) => item.date >= selectedDate && item.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  const selectedIds = JSON.stringify(selectedCooks);
  const cookListChanges = JSON.stringify(
    activeCooks.map(({ id, date, multiplier, recipeId }) => [id, date, multiplier, recipeId])
  );

  const shoppingKey = JSON.stringify([selectedIds, cookListChanges, shoppingCycle]);
  const shoppingCurrent = loadedShopping?.key === shoppingKey ? loadedShopping : undefined;
  const shoppingItems = shoppingCurrent?.items ?? [];
  const shoppingLoading = shoppingCurrent === undefined;
  const shoppingFailed = shoppingCurrent?.failed === true;
  const refreshShopping = useCallback(() => setShoppingCycle((prev) => prev + 1), []);

  useEffect(() => {
    if (screen !== 'shopping') return;
    let active = true;
    const ids = JSON.parse(selectedIds) as string[] | null;
    void mealPrep.shoppingList(ids ?? undefined).then(
      (items) => {
        if (active) setLoadedShopping({ key: shoppingKey, items, failed: false });
      },
      () => {
        if (active) setLoadedShopping({ key: shoppingKey, items: [], failed: true });
      }
    );
    return () => {
      active = false;
    };
  }, [screen, selectedIds, shoppingKey]);

  const labels = Object.fromEntries(
    getMealTypeOptions(theme, t).map(({ id, label }) => [id, label])
  );
  const closeForm = () => setEntry(undefined);
  const saved = () => {
    closeForm();
    void reload();
    refreshShopping();
  };
  const errorToast = () =>
    showSnackbar(
      'error',
      tr(
        'saveError',
        'Could not save this change. Check the date and available portions, then try again.'
      )
    );
  const savedPortion = (operation: string, mode: 'log' | 'discard' | 'close') => {
    saved();
    if (mode === 'log') onDiaryChanged?.();
    showUndoSnackbar({
      message:
        mode === 'log'
          ? tr('logged', 'Portion added to your diary.')
          : mode === 'discard'
            ? tr('discarded', 'Portion discarded.')
            : tr('batchClosed', 'Batch closed.'),
      context: 'mealPrep.undoPortion',
      undo: async () => {
        await mealPrep.undoPortion(operation);
        await reload();
        onDiaryChanged?.();
      },
    });
  };

  const screenTitles = {
    hub: tr('planningTitle', 'Meal planning'),
    batches: tr('cookedBatches', 'Cooked batches'),
    cooks: tr('cookPlans', 'Cook plans'),
    shopping: tr('shoppingList', 'Shopping list'),
    agenda: tr('plannedMeals', 'Planned meals'),
  };
  const destinations = [
    { target: 'batches', icon: Box },
    { target: 'cooks', icon: CookingPot },
    { target: 'shopping', icon: ShoppingCart },
    { target: 'agenda', icon: CalendarDays },
  ] as const;
  const batchFilters = [
    { value: 'batches', label: tr('batches', 'Active batches') },
    { value: 'history', label: tr('history', 'History') },
  ] as const;

  const selectOrDeselectCook = (id: string) => {
    setSelectedCooks((prev) => {
      const current = prev ?? activeCooks.map((cook) => cook.id);
      if (current.includes(id)) return current.filter((value) => value !== id);
      return [...current, id];
    });
  };

  const toggleItem = (item: PrepShoppingItem) => {
    if (shoppingBusy.current.has(item.id)) return;
    shoppingBusy.current.add(item.id);
    void mealPrep
      .saveShoppingItem({ ...item, checked: !item.checked })
      .then(refreshShopping, errorToast)
      .finally(() => shoppingBusy.current.delete(item.id));
  };

  const batchCards = (batchFilter === 'history' ? finishedBatches : activeBatches).map((batch) => (
    <PrepCard
      key={batch.id}
      title={batch.name}
      icon={Box}
      detail={tr('batchDescription', 'Cooked {{date}} · {{servings}} servings', {
        date: dateLabel(batch.cookedOn),
        servings: num(batch.servings),
      })}
    >
      <PrepTitle>
        {tr('servingsLeft', '{{amount}} servings left', { amount: num(batch.remaining) })}
      </PrepTitle>
      <View
        importantForAccessibility="no"
        className="h-1.5 overflow-hidden rounded-full"
        style={{ backgroundColor: theme.colors.border.light }}
      >
        <View
          className="h-full rounded-full"
          style={{
            width: `${Math.min(100, Math.max(0, (100 * batch.remaining) / batch.servings))}%`,
            backgroundColor: theme.colors.accent.primary,
          }}
        />
      </View>
      {batch.note ? <PrepCaption>{batch.note}</PrepCaption> : null}
      {batch.unassigned < batch.remaining ? (
        <PrepCaption>
          {tr('unassigned', '{{amount}} servings available to reserve.', {
            amount: num(batch.unassigned),
          })}
        </PrepCaption>
      ) : null}
      {batchFilter !== 'history' ? (
        <>
          <Button
            label={tr('logPortion', 'Log portion')}
            icon={Check}
            variant="gradientCta"
            width="full"
            disabled={batch.unassigned <= 0}
            onPress={() => setEntry({ kind: 'portion', batchId: batch.id, mode: 'log' })}
          />
          <View className="flex-row flex-wrap gap-3">
            <TextButton
              label={tr('editBatch', 'Edit batch')}
              icon={Pencil}
              onPress={() => setEntry({ kind: 'batch', batchId: batch.id })}
            />
            <TextButton
              label={tr('discardPortion', 'Discard portion')}
              icon={Trash2}
              disabled={batch.unassigned <= 0}
              onPress={() => setEntry({ kind: 'portion', batchId: batch.id, mode: 'discard' })}
            />
            <TextButton
              label={tr('closeBatch', 'Close batch')}
              icon={Box}
              tone="muted"
              onPress={() => setEntry({ kind: 'portion', batchId: batch.id, mode: 'close' })}
            />
          </View>
        </>
      ) : null}
      {batch.portions.filter((part) => !part.undone).length > 0 ? (
        <View className="gap-1">
          <PrepTitle>{tr('batchHistory', 'Batch history')}</PrepTitle>
          {batch.portions
            .filter((part) => !part.undone)
            .slice(0, 12)
            .map((part) => (
              <PrepCaption key={part.id}>
                {part.date ? dateLabel(part.date) + ' · ' : ''}
                {tr('servingCount', '{{amount}} servings', { amount: num(part.servings) })} ·{' '}
                {part.kind === 'logged'
                  ? tr('portionLogged', 'Logged')
                  : tr('portionDiscarded', 'Discarded')}
              </PrepCaption>
            ))}
        </View>
      ) : null}
    </PrepCard>
  ));

  return (
    <FullScreenModal
      visible
      title={screenTitles[screen]}
      onClose={goBack}
      scrollViewRef={scrollViewRef}
    >
      <View className="gap-4 px-4 pb-8 pt-5">
        {screen === 'hub'
          ? destinations.map(({ target, icon }) => (
              <MealPrepNavigationRow
                key={target}
                title={screenTitles[target]}
                icon={icon}
                onPress={() => navigate(target)}
              />
            ))
          : null}
        {screen === 'batches' ? (
          <View className="flex-row flex-wrap gap-2" accessibilityLabel={screenTitles.batches}>
            {batchFilters.map(({ value, label }) => (
              <Chip
                role="radio"
                key={value}
                label={label}
                selected={value === batchFilter}
                onPress={() => setBatchFilter(value)}
              />
            ))}
          </View>
        ) : null}
        {screen !== 'hub' && loading ? (
          <ActivityIndicator color={theme.colors.accent.primary} />
        ) : null}
        {screen !== 'hub' && failed ? (
          <PrepCard title={tr('loadFailed', 'Could not load Meal prep')}>
            <TextButton label={tr('retry', 'Try again')} onPress={() => void reload()} />
          </PrepCard>
        ) : null}
        {screen === 'batches' ? (
          <>
            {batchFilter === 'batches' ? (
              <Button
                label={tr('trackBatch', 'Track a batch')}
                icon={Plus}
                width="full"
                onPress={() => setEntry({ kind: 'batch' })}
              />
            ) : null}
            {batchCards}
            {!loading && !failed && batchCards.length === 0 ? (
              <PrepCard
                title={
                  batchFilter === 'history'
                    ? tr('noBatchHistory', 'No finished batches yet')
                    : tr('noBatches', 'No active batches')
                }
                detail={
                  batchFilter === 'history'
                    ? tr(
                        'historyHelp',
                        'Finished batches stay here. Food you already logged stays in the diary.'
                      )
                    : tr(
                        'noBatchHelp',
                        'Use a saved recipe to track what you cooked and see what is still available.'
                      )
                }
                icon={Box}
              />
            ) : null}
          </>
        ) : null}
        {screen === 'cooks' ? (
          <>
            <Button
              label={tr('planCook', 'Plan to cook')}
              width="full"
              icon={Plus}
              onPress={() => setEntry({ kind: 'cook' })}
            />
            <PrepCaption>
              {tr(
                'cookNotBatch',
                'This is a plan, not a cooked batch. Nothing is added to your diary.'
              )}
            </PrepCaption>
            {!loading && !activeCooks.length ? (
              <PrepCard title={tr('noCooks', 'No upcoming cook plans')} icon={CookingPot} />
            ) : null}
            {activeCooks.map((cook) => (
              <PrepCard
                key={cook.id}
                title={cook.name}
                icon={CookingPot}
                detail={tr(
                  'cookDescription',
                  '{{date}} · {{multiplier}}× recipe · {{servings}} servings',
                  {
                    date: dateLabel(cook.date),
                    multiplier: num(cook.multiplier),
                    servings: num(cook.expectedServings),
                  }
                )}
              >
                {cook.note ? <PrepCaption>{cook.note}</PrepCaption> : null}
                <Button
                  label={tr('markCooked', 'Mark as cooked')}
                  icon={Check}
                  width="full"
                  onPress={() => setEntry({ kind: 'batch', cookId: cook.id })}
                />
                <View className="flex-row flex-wrap gap-3">
                  <TextButton
                    label={tr('editCook', 'Edit cook plan')}
                    icon={Pencil}
                    onPress={() => setEntry({ kind: 'cook', cookId: cook.id })}
                  />
                  <TextButton
                    label={tr('cancelCook', 'Cancel this cook')}
                    icon={Trash2}
                    tone="muted"
                    onPress={() => setConfirm({ type: 'cancelCook', id: cook.id })}
                  />
                </View>
              </PrepCard>
            ))}
            <TextButton
              label={tr('shoppingList', 'Shopping list')}
              icon={ShoppingCart}
              onPress={() => navigate('shopping')}
            />
          </>
        ) : null}
        {screen === 'shopping' ? (
          <>
            <PrepCard
              title={tr('shoppingList', 'Shopping list')}
              detail={tr(
                'shoppingHelp',
                'Ingredients are counted once per cook and combined only when they use compatible units.'
              )}
              icon={ShoppingCart}
            >
              {activeCooks.length ? (
                <View className="flex-row flex-wrap gap-2">
                  {activeCooks.map((cook) => (
                    <Chip
                      key={cook.id}
                      role="checkbox"
                      label={`${cook.name} · ${dateLabel(cook.date)}`}
                      selected={selectedCooks === null || selectedCooks.includes(cook.id)}
                      onPress={() => selectOrDeselectCook(cook.id)}
                    />
                  ))}
                </View>
              ) : null}
              {selectedCooks !== null ? (
                <TextButton
                  label={tr('allCooks', 'Use all cook plans')}
                  onPress={() => setSelectedCooks(null)}
                />
              ) : null}
            </PrepCard>
            <Button
              label={tr('addItem', 'Add shopping item')}
              icon={Plus}
              width="full"
              onPress={() => setEntry({ kind: 'shopping' })}
            />
            {shoppingLoading ? <ActivityIndicator color={theme.colors.accent.primary} /> : null}
            {shoppingFailed ? (
              <PrepCard title={tr('loadShoppingFailed', 'Could not load the shopping list')}>
                <TextButton label={tr('retry', 'Try again')} onPress={refreshShopping} />
              </PrepCard>
            ) : null}
            {([false, true] as const).map((checked) => {
              const items = shoppingItems.filter((item) => item.checked === checked);
              if (!items.length) return null;
              return (
                <View key={String(checked)} className="gap-2">
                  <PrepTitle>
                    {checked ? tr('alreadyHave', 'Already have') : tr('toGet', 'To get')}
                  </PrepTitle>
                  {items.map((item) => (
                    <PrepCard
                      key={item.id}
                      title={`${item.name} · ${num(item.quantity)} ${item.unit}`}
                      detail={
                        item.sources
                          .map(
                            (source) =>
                              activeCooks.find((cook) => cook.id === source)?.name ?? source
                          )
                          .join(' · ') || undefined
                      }
                      icon={ListChecks}
                    >
                      {item.changed ? (
                        <PrepCaption>
                          {tr('shoppingChanged', 'A cook changed. Check this quantity again.')}
                        </PrepCaption>
                      ) : null}
                      <View className="flex-row flex-wrap items-center gap-3">
                        <Chip
                          role="checkbox"
                          selected={item.checked}
                          label={tr('alreadyHaveIt', 'Already have it')}
                          onPress={() => toggleItem(item)}
                        />
                        <TextButton
                          icon={Pencil}
                          label={tr('editItem', 'Edit shopping item')}
                          onPress={() => setEntry({ kind: 'shopping', item })}
                        />
                      </View>
                    </PrepCard>
                  ))}
                </View>
              );
            })}
            {!shoppingLoading && !shoppingFailed && shoppingItems.length === 0 ? (
              <PrepCaption>
                {tr('emptyList', 'Plan a cook or add an ingredient to start your list.')}
              </PrepCaption>
            ) : null}
          </>
        ) : null}
        {screen === 'agenda' ? (
          <>
            <TextButton
              label={
                planningEnabled
                  ? tr('pausePlanning', 'Pause meal planning')
                  : tr('resumePlanning', 'Resume meal planning')
              }
              icon={CalendarDays}
              disabled={planningBusy || loading}
              onPress={() => {
                setPlanningBusy(true);
                void mealPrep
                  .setPlanningEnabled(!planningEnabled)
                  .then(reload, errorToast)
                  .finally(() => setPlanningBusy(false));
              }}
            />
            {!planningEnabled ? (
              <PrepCard
                title={tr(
                  'pausedPlanning',
                  'Planning is paused. Your meals are saved and nothing in the diary has changed.'
                )}
                icon={CalendarDays}
              />
            ) : null}
            <PrepDate
              label={tr('startOfAgenda', 'Show plans starting on')}
              date={selectedDate}
              onChange={setSelectedDate}
            />
            <View className="flex-row flex-wrap gap-3">
              <TextButton
                label={tr('previousWeek', 'Previous 7 days')}
                icon={ChevronLeft}
                onPress={() =>
                  setSelectedDate(
                    formatLocalCalendarDayIso(
                      localCalendarDayPlusDays(parseLocalCalendarDate(selectedDate), -7)
                    )
                  )
                }
              />
              <TextButton
                label={tr('nextWeek', 'Next 7 days')}
                icon={ChevronRight}
                iconPosition="right"
                onPress={() =>
                  setSelectedDate(
                    formatLocalCalendarDayIso(
                      localCalendarDayPlusDays(parseLocalCalendarDate(selectedDate), 7)
                    )
                  )
                }
              />
            </View>
            <Button
              label={tr('planMeal', 'Plan a meal')}
              icon={Plus}
              width="full"
              disabled={!planningEnabled}
              onPress={() => setEntry({ kind: 'reservation' })}
            />
            <Button
              label={tr('suggestMeal', 'Suggest a meal')}
              icon={Lightbulb}
              variant="outline"
              width="full"
              disabled={loading || failed || !planningEnabled}
              onPress={() => setEntry({ kind: 'suggest' })}
            />
            <Button
              label={tr('buildWithAi', 'Build with ChatGPT or Claude')}
              icon={MessageSquareText}
              variant="outline"
              width="full"
              disabled={!planningEnabled}
              onPress={() => setEntry({ kind: 'import' })}
            />
            <PrepCaption>
              {tr(
                'plannedNotLogged',
                'Planned food does not count toward your intake until you log it.'
              )}
            </PrepCaption>
            {!loading && !weekPlans.length ? (
              <PrepCard
                title={tr('noPlans', 'Nothing planned for these days')}
                icon={CalendarDays}
              />
            ) : null}
            {weekPlans.map((plan) => (
              <PrepCard
                key={plan.id}
                plated
                title={plan.name}
                icon={CalendarDays}
                detail={tr('plannedDescription', '{{date}} · {{meal}} · {{count}} servings', {
                  date: dateLabel(plan.date),
                  meal: labels[plan.mealType],
                  count: num(plan.servings),
                })}
              >
                <PrepCaption>
                  {plan.batchId
                    ? tr('reservedBatch', 'Reserved from a cooked batch')
                    : tr('plannedRecipe', 'Saved recipe · not logged')}
                </PrepCaption>
                {plan.note ? <PrepCaption>{plan.note}</PrepCaption> : null}
                <View className="flex-row flex-wrap gap-3">
                  <TextButton
                    label={tr('logPortion', 'Log portion')}
                    icon={Check}
                    disabled={!planningEnabled || plan.date > TODAY()}
                    onPress={() =>
                      setEntry({ kind: 'portion', reservationId: plan.id, mode: 'log' })
                    }
                  />
                  <TextButton
                    label={tr('editReservation', 'Move or replace meal')}
                    icon={Pencil}
                    disabled={!planningEnabled}
                    onPress={() => setEntry({ kind: 'reservation', reservationId: plan.id })}
                  />
                  <TextButton
                    label={tr('skipMeal', 'Skip meal')}
                    icon={Clock3}
                    disabled={!planningEnabled}
                    tone="muted"
                    onPress={() => setConfirm({ type: 'skip', id: plan.id })}
                  />
                </View>
              </PrepCard>
            ))}
            <TextButton
              label={tr('mealBudgets', 'Meal budgets')}
              icon={Scale}
              disabled={!planningEnabled}
              onPress={() => setEntry({ kind: 'budget' })}
            />
          </>
        ) : null}
      </View>
      {entry?.kind === 'batch' ? (
        <BatchForm
          key={entry.batchId ?? entry.cookId ?? entry.recipe?.id ?? 'new'}
          meals={meals}
          recipe={entry.recipe}
          batch={state.batches.find((batch) => batch.id === entry.batchId)}
          cook={state.cookPlans.find((cook) => cook.id === entry.cookId)}
          onClose={closeForm}
          onSaved={saved}
        />
      ) : null}
      {entry?.kind === 'cook' ? (
        <CookForm
          key={entry.cookId ?? entry.recipe?.id ?? 'new'}
          meals={meals}
          recipe={entry.recipe}
          cook={state.cookPlans.find((cook) => cook.id === entry.cookId)}
          onClose={closeForm}
          onSaved={saved}
        />
      ) : null}
      {entry?.kind === 'portion'
        ? (() => {
            const reservation = state.reservations.find((item) => item.id === entry.reservationId);
            const batch = state.batches.find(
              (item) => item.id === (entry.batchId ?? reservation?.batchId)
            );
            if (!batch && !reservation) return null;
            const mode = entry.mode;
            return (
              <PortionForm
                key={entry.batchId ?? entry.reservationId}
                batch={batch}
                reservation={reservation}
                mode={mode}
                initialDate={initialDate}
                initialMealType={initialMealType}
                onClose={closeForm}
                onSaved={(operation) => savedPortion(operation, mode)}
              />
            );
          })()
        : null}
      {entry?.kind === 'reservation' ? (
        <ReservationForm
          key={entry.reservationId ?? 'new'}
          batches={activeBatches}
          meals={meals}
          selectedDate={selectedDate}
          reservation={state.reservations.find((item) => item.id === entry.reservationId)}
          onClose={closeForm}
          onSaved={saved}
        />
      ) : null}
      {entry?.kind === 'budget' ? (
        <BudgetForm
          selectedDate={selectedDate}
          sharesByDate={Object.fromEntries(state.budgets.map(({ date, shares }) => [date, shares]))}
          onClose={closeForm}
          onSaved={saved}
        />
      ) : null}
      {entry?.kind === 'shopping' ? (
        <ShoppingItemForm
          key={entry.item?.id ?? 'new'}
          item={entry.item}
          onClose={closeForm}
          onSaved={saved}
        />
      ) : null}
      {entry?.kind === 'suggest' ? (
        <MealPrepSuggestions
          initialDate={selectedDate}
          initialMealType={initialMealType}
          reservations={state.reservations}
          onClose={closeForm}
          onSaved={(date) => {
            setSelectedDate(date);
            void reloadMeals();
            saved();
          }}
        />
      ) : null}
      {entry?.kind === 'import' ? (
        <ExternalMealPlanModal
          visible
          onClose={closeForm}
          onCreated={(startDate) => {
            setSelectedDate(formatLocalCalendarDayIso(startDate));
            void reloadMeals();
            saved();
          }}
        />
      ) : null}
      {confirm ? (
        <ConfirmationModal
          visible
          title={
            confirm.type === 'skip'
              ? tr('skipMeal', 'Skip meal')
              : tr('cancelCook', 'Cancel this cook')
          }
          message={
            confirm.type === 'skip'
              ? tr('skipNotice', 'This releases any reserved portion without changing your diary.')
              : tr(
                  'cancelCookNotice',
                  'This removes the planned cook from the shopping list. It does not change completed batches.'
                )
          }
          confirmLabel={
            confirm.type === 'skip'
              ? tr('skipMeal', 'Skip meal')
              : tr('cancelCook', 'Cancel this cook')
          }
          onClose={() => setConfirm(undefined)}
          isLoading={confirmBusy}
          onConfirm={async () => {
            setConfirmBusy(true);
            try {
              if (confirm.type === 'skip') await mealPrep.skipReservation(confirm.id);
              else await mealPrep.cancelCookPlan(confirm.id);
              void reload();
            } catch {
              errorToast();
            } finally {
              setConfirmBusy(false);
            }
          }}
        />
      ) : null}
    </FullScreenModal>
  );
}
