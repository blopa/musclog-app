import {
  Box,
  CalendarDays,
  Clock3,
  CookingPot,
  Lightbulb,
  MessageSquareText,
  Pencil,
  Plus,
  Scale,
  Share2,
  Trash2,
} from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { HeaderMenuButton } from 'platework/src/components/HeaderMenuButton';
import { TextButton } from 'platework/src/components/TextButton';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { CreateMealModal } from '@/components/modals/CreateMealModal';
import { ExternalMealPlanModal } from '@/components/modals/ExternalMealPlanModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { BatchesTab } from '@/components/nutrition/mealPrep/BatchesTab';
import { CooksTab } from '@/components/nutrition/mealPrep/CooksTab';
import {
  BatchForm,
  BudgetForm,
  CookForm,
  PortionForm,
  type PrepTab,
  ReservationForm,
  ShoppingItemForm,
} from '@/components/nutrition/mealPrep/MealPrepForms';
import { MealPrepSuggestions } from '@/components/nutrition/mealPrep/MealPrepSuggestions';
import {
  type PrepBatch,
  type PrepCook,
  PrepNote,
  type PrepReservation,
  type PrepShoppingItem,
  TODAY,
  useMealPrepState,
  usePrepFormat,
} from '@/components/nutrition/mealPrep/mealPrepUi';
import { PlanTab } from '@/components/nutrition/mealPrep/PlanTab';
import { PrepNavigation } from '@/components/nutrition/mealPrep/PrepNavigation';
import { ShoppingTab } from '@/components/nutrition/mealPrep/ShoppingTab';
import { useSnackbar } from '@/context/SnackbarContext';
import type { MealType } from '@/database/models';
import type Meal from '@/database/models/Meal';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useMeals, type UseMealsResultBasic } from '@/hooks/useMeals';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { buildShoppingListMessage } from '@/utils/shoppingListShare';
import { formatShoppingUnit } from '@/utils/shoppingUnits';
import { showUndoSnackbar } from '@/utils/undoSnackbar';

export type PrepEntry =
  | { kind: 'batch'; recipe?: Meal; batchId?: string; cookId?: string }
  | { kind: 'cook'; recipe?: Meal; cookId?: string }
  | { kind: 'portion'; batchId?: string; reservationId?: string; mode: 'log' | 'discard' | 'close' }
  | { kind: 'reservation'; reservationId?: string }
  | { kind: 'shopping'; item?: PrepShoppingItem }
  | { kind: 'suggest' }
  | { kind: 'createMeal' }
  | { kind: 'budget' }
  | { kind: 'import' };

type Confirm = { type: 'cancelCook' | 'skip'; id: string };

type Panel =
  | { kind: 'add' }
  | { kind: 'options' }
  | { kind: 'shopping' }
  | { kind: 'plan'; plan: PrepReservation }
  | { kind: 'batch'; batch: PrepBatch }
  | { kind: 'cook'; cook: PrepCook };

type Props = {
  onClose: () => void;
  initialEntry?: PrepEntry;
  initialTab?: PrepTab;
  initialDate?: Date;
  initialMealType?: MealType;
  onDiaryChanged?: () => void;
};

const NO_ITEMS: PrepShoppingItem[] = [];

export function MealPrepModal({
  onClose,
  initialEntry,
  initialTab = initialEntry?.kind === 'cook' ? 'cooks' : 'plan',
  initialDate,
  initialMealType,
  onDiaryChanged,
}: Props) {
  const { t, num } = usePrepFormat();
  const theme = useTheme();
  const { showSnackbar } = useSnackbar();
  const { shareText } = useNativeShareText();
  const { state, loading, failed, reload } = useMealPrepState();
  const { meals, refresh: reloadMeals } = useMeals({
    getAll: true,
    mode: 'list',
  }) as UseMealsResultBasic;
  const [tab, setTab] = useState<PrepTab>(initialTab);
  const scrollViewRef = useRef<KeyboardAwareScrollViewRef>(null);
  const [entry, setEntry] = useState<PrepEntry | undefined>(initialEntry);
  const [panel, setPanel] = useState<Panel>();
  const [selectedDate, setSelectedDate] = useState(() =>
    initialDate ? formatLocalCalendarDayIso(initialDate) : TODAY()
  );
  const [confirm, setConfirm] = useState<Confirm>();
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [planningBusy, setPlanningBusy] = useState(false);
  const [selectedCooks, setSelectedCooks] = useState<string[] | null>(null);
  const shoppingBusy = useRef(new Set<string>());
  const planningEnabled = state.planningEnabled !== false;

  const activeCooks = useMemo(
    () =>
      state.cookPlans
        .filter((cook) => cook.status === 'planned')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [state.cookPlans]
  );
  const activeBatches = state.batches.filter((batch) => !batch.closed && batch.remaining > 0);
  const activePlans = state.reservations.filter((item) => item.status === 'planned');

  const shoppingKey = JSON.stringify([
    selectedCooks,
    activeCooks.map(({ id, date, multiplier, recipeId }) => [id, date, multiplier, recipeId]),
  ]);
  const shopping = useKeyedAsync(
    tab === 'shopping' ? shoppingKey : null,
    (key) => {
      const [ids] = JSON.parse(key) as [string[] | null];
      return mealPrep.shoppingList(ids ?? undefined);
    },
    NO_ITEMS,
    { scope: 'MealPrep.shoppingList' }
  );
  const refreshShopping = shopping.reload;

  const changeTab = (next: PrepTab) => {
    setTab(next);
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  };

  const closeForm = () => setEntry(undefined);
  const saved = () => {
    closeForm();
    void reload();
    void refreshShopping();
  };

  const errorToast = () => showSnackbar('error', t('meals.prep.saveError'));
  const savedPortion = (operation: string, mode: 'log' | 'discard' | 'close') => {
    saved();
    if (mode === 'log') {
      onDiaryChanged?.();
    }

    showUndoSnackbar({
      message:
        mode === 'log'
          ? t('meals.prep.logged')
          : mode === 'discard'
            ? t('meals.prep.discarded')
            : t('meals.prep.batchClosed'),
      context: 'mealPrep.undoPortion',
      undo: async () => {
        await mealPrep.undoPortion(operation);
        await reload();
        onDiaryChanged?.();
      },
    });
  };

  const toggleCook = (id: string) =>
    setSelectedCooks((prev) => {
      const current = prev ?? activeCooks.map((cook) => cook.id);

      return current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
    });

  const toggleItem = (item: PrepShoppingItem) => {
    if (shoppingBusy.current.has(item.id)) {
      return;
    }

    shoppingBusy.current.add(item.id);
    void mealPrep
      .saveShoppingItem({ ...item, checked: !item.checked })
      .then(refreshShopping, errorToast)
      .finally(() => shoppingBusy.current.delete(item.id));
  };

  const togglePlanning = () => {
    setPlanningBusy(true);
    void mealPrep
      .setPlanningEnabled(!planningEnabled)
      .then(reload, errorToast)
      .finally(() => setPlanningBusy(false));
  };

  const shareShoppingList = async () => {
    const message = buildShoppingListMessage({
      title: t('meals.prep.shoppingList'),
      items: shopping.value,
      formatQuantity: num,
      unitLabel: (unit) => formatShoppingUnit(unit, t),
    });
    if (!message) {
      return;
    }

    try {
      await shareText(message);
    } catch (error) {
      handleError(error, 'mealPrep.shareShoppingList');
    }
  };

  const act = (run: () => void) => () => {
    setPanel(undefined);
    run();
  };

  const panelTitle = (current: Panel) => {
    switch (current.kind) {
      case 'add':
        return t('meals.prep.addToPlan');
      case 'options':
        return t('meals.prep.planningOptions');
      case 'shopping':
        return t('meals.prep.shoppingList');
      case 'plan':
        return current.plan.name;
      case 'batch':
        return current.batch.name;
      case 'cook':
        return current.cook.name;
    }
  };

  const menuItems = (): BottomPopUpMenuItem[] => {
    const ink = theme.colors.text.primary;
    if (panel?.kind === 'add') {
      return [
        {
          icon: Plus,
          iconColor: ink,
          title: t('meals.prep.planMeal'),
          onPress: act(() => setEntry({ kind: 'reservation' })),
        },
        ...(loading || failed
          ? []
          : [
              {
                icon: Lightbulb,
                iconColor: ink,
                title: t('meals.prep.suggestMeal'),
                onPress: act(() => setEntry({ kind: 'suggest' })),
              },
            ]),
        {
          icon: MessageSquareText,
          iconColor: ink,
          title: t('meals.prep.buildWithAi'),
          onPress: act(() => setEntry({ kind: 'import' })),
        },
      ];
    }

    if (panel?.kind === 'options') {
      return [
        {
          icon: Plus,
          iconColor: ink,
          title: t('food.createMeal.title'),
          onPress: act(() => setEntry({ kind: 'createMeal' })),
        },
        {
          icon: Scale,
          iconColor: ink,
          title: t('meals.prep.mealBudgets'),
          onPress: act(() => setEntry({ kind: 'budget' })),
        },
        {
          icon: CalendarDays,
          iconColor: ink,
          title: planningEnabled ? t('meals.prep.pausePlanning') : t('meals.prep.resumePlanning'),
          onPress: act(togglePlanning),
        },
      ];
    }

    if (panel?.kind === 'shopping') {
      return [
        {
          icon: Share2,
          iconColor: ink,
          title: t('meals.prep.shareShoppingList'),
          onPress: act(() => void shareShoppingList()),
        },
      ];
    }

    if (panel?.kind === 'plan') {
      const { plan } = panel;

      return [
        {
          icon: Pencil,
          iconColor: ink,
          title: t('meals.prep.editReservation'),
          onPress: act(() => setEntry({ kind: 'reservation', reservationId: plan.id })),
        },
        {
          icon: Clock3,
          iconColor: ink,
          title: t('meals.prep.skipMeal'),
          onPress: act(() => setConfirm({ type: 'skip', id: plan.id })),
        },
      ];
    }

    if (panel?.kind === 'batch') {
      const { batch } = panel;

      return [
        {
          icon: Pencil,
          iconColor: ink,
          title: t('meals.prep.editBatch'),
          onPress: act(() => setEntry({ kind: 'batch', batchId: batch.id })),
        },
        ...(batch.unassigned > 0
          ? [
              {
                icon: Trash2,
                iconColor: ink,
                title: t('meals.prep.discardPortion'),
                onPress: act(() =>
                  setEntry({ kind: 'portion', batchId: batch.id, mode: 'discard' })
                ),
              },
            ]
          : []),
        {
          icon: Box,
          iconColor: ink,
          title: t('meals.prep.closeBatch'),
          onPress: act(() => setEntry({ kind: 'portion', batchId: batch.id, mode: 'close' })),
        },
      ];
    }

    if (panel?.kind === 'cook') {
      const { cook } = panel;

      return [
        {
          icon: Pencil,
          iconColor: ink,
          title: t('meals.prep.editCook'),
          onPress: act(() => setEntry({ kind: 'cook', cookId: cook.id })),
        },
        {
          icon: Trash2,
          iconColor: theme.colors.status.error,
          titleColor: theme.colors.status.error,
          title: t('meals.prep.cancelCook'),
          onPress: act(() => setConfirm({ type: 'cancelCook', id: cook.id })),
        },
      ];
    }

    return [];
  };

  const footers: Record<PrepTab, { label: string; icon: typeof Plus; onPress: () => void }> = {
    plan: {
      label: t('meals.prep.addToPlan'),
      icon: Plus,
      onPress: () => setPanel({ kind: 'add' }),
    },
    batches: {
      label: t('meals.prep.trackBatch'),
      icon: Box,
      onPress: () => setEntry({ kind: 'batch' }),
    },
    cooks: {
      label: t('meals.prep.planCook'),
      icon: CookingPot,
      onPress: () => setEntry({ kind: 'cook' }),
    },
    shopping: {
      label: t('meals.prep.addItem'),
      icon: Plus,
      onPress: () => setEntry({ kind: 'shopping' }),
    },
  };
  const footer = footers[tab];
  const disabledFooter = tab === 'plan' && !planningEnabled;

  return (
    <FullScreenModal
      visible
      title={t('meals.prep.planningTitle')}
      onClose={onClose}
      scrollViewRef={scrollViewRef}
      headerRight={
        <HeaderMenuButton
          accessibilityLabel={t('meals.prep.planningOptions')}
          onPress={() => setPanel({ kind: 'options' })}
          testID="meal-prep-options"
        />
      }
      footer={
        <View className="px-4 pb-5">
          <Button
            label={footer.label}
            icon={footer.icon}
            variant="gradientCta"
            width="full"
            disabled={disabledFooter || planningBusy}
            onPress={footer.onPress}
          />
        </View>
      }
    >
      <View className="gap-5 px-4 pb-8 pt-5">
        <PrepNavigation value={tab} onChange={changeTab} />
        {loading ? <ActivityIndicator color={theme.colors.accent.primary} /> : null}
        {failed ? (
          <View className="gap-2">
            <PrepNote tone="error">{t('meals.prep.loadFailed')}</PrepNote>
            <TextButton label={t('meals.prep.retry')} onPress={() => void reload()} />
          </View>
        ) : null}
        {tab === 'plan' ? (
          <PlanTab
            start={selectedDate}
            onStartChange={setSelectedDate}
            plans={activePlans}
            enabled={planningEnabled}
            onLog={(plan) => setEntry({ kind: 'portion', reservationId: plan.id, mode: 'log' })}
            onMenu={(plan) => setPanel({ kind: 'plan', plan })}
          />
        ) : null}
        {tab === 'batches' ? (
          <BatchesTab
            batches={state.batches}
            onLog={(batch) => setEntry({ kind: 'portion', batchId: batch.id, mode: 'log' })}
            onMenu={(batch) => setPanel({ kind: 'batch', batch })}
          />
        ) : null}
        {tab === 'cooks' ? (
          <CooksTab
            cooks={activeCooks}
            onCooked={(cook) => setEntry({ kind: 'batch', cookId: cook.id })}
            onMenu={(cook) => setPanel({ kind: 'cook', cook })}
            onShopping={() => changeTab('shopping')}
          />
        ) : null}
        {tab === 'shopping' ? (
          <ShoppingTab
            cooks={activeCooks}
            selectedCooks={selectedCooks}
            onToggleCook={toggleCook}
            onAllCooks={() => setSelectedCooks(null)}
            items={shopping.value}
            loading={shopping.isLoading}
            failed={shopping.failed}
            onRetry={() => void refreshShopping()}
            onToggleItem={toggleItem}
            onEditItem={(item) => setEntry({ kind: 'shopping', item })}
            onMenu={() => setPanel({ kind: 'shopping' })}
          />
        ) : null}
      </View>
      {panel ? (
        <BottomPopUpMenu
          visible
          onClose={() => setPanel(undefined)}
          title={panelTitle(panel)}
          items={menuItems()}
        />
      ) : null}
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
            if (!batch && !reservation) {
              return null;
            }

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
      {entry?.kind === 'createMeal' ? (
        <CreateMealModal visible onClose={closeForm} onSave={() => void reloadMeals()} />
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
          title={confirm.type === 'skip' ? t('meals.prep.skipMeal') : t('meals.prep.cancelCook')}
          message={
            confirm.type === 'skip' ? t('meals.prep.skipNotice') : t('meals.prep.cancelCookNotice')
          }
          confirmLabel={
            confirm.type === 'skip' ? t('meals.prep.skipMeal') : t('meals.prep.cancelCook')
          }
          onClose={() => setConfirm(undefined)}
          isLoading={confirmBusy}
          onConfirm={async () => {
            setConfirmBusy(true);
            try {
              if (confirm.type === 'skip') {
                await mealPrep.skipReservation(confirm.id);
              } else {
                await mealPrep.cancelCookPlan(confirm.id);
              }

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
