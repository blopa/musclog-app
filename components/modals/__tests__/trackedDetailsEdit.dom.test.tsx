import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { MealGroupDetailsModal } from '@/components/modals/MealGroupDetailsModal';
import { FoodMealDetailsModal } from '@/components/modals/FoodMealDetailsModal';
import { scaleMealNutritionLogsToTotalGrams } from '@/database/services/NutritionService';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';

let mockIntuitiveEatingMode = false;

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = {
    t: (key: string, params?: Record<string, unknown>) =>
      key === 'food.macroValueFormat' && params
        ? `${params.value}${params.unit} ${params.label}`
        : key,
    i18n: { language: 'en-US' },
  };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    units: 'metric',
    intuitiveEatingMode: mockIntuitiveEatingMode,
    isAiConfigured: true,
  }),
}));
jest.mock('@/hooks/useEnergyUnit', () => {
  const value = { formatEnergy: (v: number) => String(v), unitLabel: 'kcal' };
  return { useEnergyUnit: () => value };
});
jest.mock('@/hooks/useFormatAppNumber', () => {
  const value = { formatRoundedDecimal: (v: number) => String(v) };
  return { useFormatAppNumber: () => value };
});
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: () => false }));
jest.mock('@/context/SnackbarContext', () => {
  const value = { showSnackbar: jest.fn() };
  return { useSnackbar: () => value };
});
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/feedbackHaptics', () => ({ confirmHaptic: jest.fn() }));
jest.mock('@/database/services/NutritionService', () => ({
  scaleMealNutritionLogsToTotalGrams: jest.fn(),
}));
jest.mock('@/components/cards/FoodInfoCard', () => ({ FoodInfoCard: mockFoodInfoCard }));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/database/models/Food', () => ({ __esModule: true, default: class {} }));

function mockNull() {
  return null;
}

function mockFoodInfoCard({
  food,
}: {
  food: { calories: number; protein: number; carbs: number; fat: number; fiber: number };
}) {
  const { calories, protein, carbs, fat, fiber } = food;

  return (
    <span>{`totals:${[calories, protein, carbs, fat, fiber].join('/')}:${mockIntuitiveEatingMode}`}</span>
  );
}

function mockFullScreenModal({
  children,
  footer,
  title,
}: {
  children?: React.ReactNode;
  footer?: React.ReactNode;
  title?: string;
}) {
  return (
    <div>
      <span>{title}</span>
      {children}
      {footer}
    </div>
  );
}

function mockGenericCard({
  children,
  isPressable,
  onPress,
}: {
  children?: React.ReactNode;
  isPressable?: boolean;
  onPress?: () => void;
}) {
  return isPressable ? <button onClick={onPress}>{children}</button> : <div>{children}</div>;
}

function mockButton({ label, onPress }: { label: string; onPress: () => void }) {
  return <button onClick={onPress}>{label}</button>;
}

function mockTrackingStub({
  foodLog,
  onClose,
  onFoodTracked,
}: {
  foodLog: { id: string };
  onClose: () => void;
  onFoodTracked: () => void;
}) {
  return (
    <div>
      <span>{`log:${foodLog.id}`}</span>
      <button onClick={onClose}>close-edit</button>
      <button
        onClick={() => {
          onClose();
          onFoodTracked();
        }}
      >
        save-edit
      </button>
    </div>
  );
}

function mockScaleStub({
  initialTotalGrams,
  onClose,
  onConfirm,
}: {
  initialTotalGrams: number;
  onClose: () => void;
  onConfirm: (grams: number) => void;
}) {
  return (
    <div>
      <span>{`initial:${initialTotalGrams}`}</span>
      <button onClick={onClose}>close-scale</button>
      <button onClick={() => onConfirm(300)}>confirm-scale</button>
    </div>
  );
}

function mockIncreaseStub({
  entry,
  onClose,
  onIncreased,
}: {
  entry: { log: { id: string } } | null;
  onClose: () => void;
  onIncreased: () => void;
}) {
  return (
    <div>
      <span>{`increase:${entry?.log.id}`}</span>
      <button onClick={onClose}>close-increase</button>
      <button onClick={onIncreased}>confirm-increase</button>
    </div>
  );
}

jest.mock('@/components/modals/AdjustBatchPortionSheet', () => ({
  AdjustBatchPortionSheet: mockNull,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: mockNull }));
jest.mock('@/services/mealPrep', () => ({ mealPrep: {} }));

jest.mock('@/components/modals/IncreasePortionSheet', () => ({
  IncreasePortionSheet: mockIncreaseStub,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({ FullScreenModal: mockFullScreenModal }));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: mockTrackingStub,
}));
jest.mock('@/components/modals/ScaleMealPortionModal', () => ({
  ScaleMealPortionModal: mockScaleStub,
}));
jest.mock('platework/src/components/Button', () => ({ Button: mockButton }));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: ({
    food,
    nutritionalData,
    useQualityAccordion,
  }: {
    food: { source?: string };
    nutritionalData: { potassium?: number };
    useQualityAccordion?: boolean;
  }) => (
    <>
      <span>{`accordion:${useQualityAccordion}`}</span>
      <span>{`source:${food.source ?? 'none'}`}</span>
      <span>{`potassium:${nutritionalData.potassium ?? 0}`}</span>
    </>
  ),
}));
jest.mock('platework/src/components/GenericCard', () => ({ GenericCard: mockGenericCard }));

function mockChevron() {
  return <span data-testid="ingredient-chevron" />;
}

jest.mock('platework/src/components/ChevronIndicator', () => ({ ChevronIndicator: mockChevron }));

const nutrients = { calories: 200, protein: 10, carbs: 20, fat: 5, fiber: 2, alcohol: 0 };

function makeLog(id: string, date = new Date(2026, 10, 30, 14, 0).getTime()) {
  return {
    id,
    date,
    type: 'dinner',
    timezone: null,
    getConsumedMicros: jest.fn(async () => ({})),
  };
}

function makeFoodEntry() {
  return {
    log: makeLog('log-food'),
    food: null,
    nutrients,
    gramWeight: 100,
    displayName: 'Oats',
    mealType: 'lunch',
  } as unknown as React.ComponentProps<typeof FoodMealDetailsModal>['entry'];
}

function makeGroupEntries(zeroWeight = false) {
  return [
    {
      log: makeLog('log-rice'),
      food: null,
      nutrients,
      gramWeight: zeroWeight ? 0 : 100,
      displayName: 'Rice',
    },
    {
      log: makeLog('log-beans', new Date(2026, 10, 30, 13, 15).getTime()),
      food: null,
      nutrients,
      gramWeight: zeroWeight ? 0 : 50,
      displayName: 'Beans',
    },
  ];
}

describe('FoodMealDetailsModal edit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens the edit sheet for the entry log only after the edit button is pressed', () => {
    render(
      <FoodMealDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        entry={makeFoodEntry()}
      />
    );

    expect(screen.queryByText('log:log-food')).toBeNull();
    fireEvent.click(screen.getByText('food.actions.edit'));
    expect(screen.getByText('log:log-food')).toBeTruthy();
  });

  it('shows the nutrition details without a show-more step', () => {
    render(
      <FoodMealDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        entry={makeFoodEntry()}
      />
    );

    expect(screen.getByText('accordion:false')).toBeTruthy();
  });

  it('shows the barcode of the logged food', () => {
    const entry = {
      ...makeFoodEntry(),
      food: { barcode: '3017620425035' },
    } as unknown as React.ComponentProps<typeof FoodMealDetailsModal>['entry'];
    render(<FoodMealDetailsModal visible onClose={jest.fn()} onSaved={jest.fn()} entry={entry} />);

    expect(screen.getByText('food.foodDetails.barcode')).toBeTruthy();
    expect(screen.getByLabelText('3017620425035')).toBeTruthy();
  });

  it.each([
    ['no food', null],
    ['no barcode', { barcode: null }],
    ['a wrong check digit', { barcode: '3017620425036' }],
  ])('shows no barcode for %s', (_case, food) => {
    const entry = {
      ...makeFoodEntry(),
      food,
    } as unknown as React.ComponentProps<typeof FoodMealDetailsModal>['entry'];
    render(<FoodMealDetailsModal visible onClose={jest.fn()} onSaved={jest.fn()} entry={entry} />);

    expect(screen.queryByText('food.foodDetails.barcode')).toBeNull();
  });

  it('closes the edit sheet without saving or closing the modal', () => {
    const onClose = jest.fn();
    const onSaved = jest.fn();
    render(
      <FoodMealDetailsModal visible onClose={onClose} onSaved={onSaved} entry={makeFoodEntry()} />
    );

    fireEvent.click(screen.getByText('food.actions.edit'));
    fireEvent.click(screen.getByText('close-edit'));

    expect(screen.queryByText('log:log-food')).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('calls onSaved and onClose once after a save', () => {
    const onClose = jest.fn();
    const onSaved = jest.fn();
    render(
      <FoodMealDetailsModal visible onClose={onClose} onSaved={onSaved} entry={makeFoodEntry()} />
    );

    fireEvent.click(screen.getByText('food.actions.edit'));
    fireEvent.click(screen.getByText('save-edit'));

    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('loads consumed micros via useKeyedAsync and narrows food.source safely', async () => {
    const log = makeLog('log-micros');
    log.getConsumedMicros.mockResolvedValue({ potassium: 350 });
    const entryWithKnownSource = {
      ...makeFoodEntry(),
      log,
      food: { source: 'usda' },
    } as unknown as React.ComponentProps<typeof FoodMealDetailsModal>['entry'];

    const { rerender } = render(
      <FoodMealDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        entry={entryWithKnownSource}
      />
    );

    await waitFor(() => expect(screen.getByText('potassium:350')).toBeTruthy());
    expect(screen.getByText('source:usda')).toBeTruthy();

    rerender(
      <FoodMealDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        entry={
          {
            ...makeFoodEntry(),
            log: makeLog('log-unknown-source'),
            food: { source: 'unexpected-source' },
          } as unknown as React.ComponentProps<typeof FoodMealDetailsModal>['entry']
        }
      />
    );

    expect(screen.getByText('source:none')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('potassium:0')).toBeTruthy());
  });
});

function pressEditInFoodDetails() {
  const details = screen.getByText('food.logDetails.title').parentElement as HTMLElement;
  fireEvent.click(within(details).getByText('food.actions.edit'));
}

describe('MealGroupDetailsModal edit and scale', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIntuitiveEatingMode = false;
  });

  it.each([false, true])(
    'gives the shared card the summed totals with intuitive eating %s',
    (intuitive) => {
      mockIntuitiveEatingMode = intuitive;
      render(
        <MealGroupDetailsModal
          visible
          onClose={jest.fn()}
          onSaved={jest.fn()}
          mealName="Bowl"
          entries={makeGroupEntries() as never}
        />
      );

      expect(screen.getByText(`totals:400/20/40/10/4:${intuitive}`)).toBeTruthy();
    }
  );

  it('sums up the meal like a food log: name, earliest time, meal type and portion', () => {
    const { container } = render(
      <MealGroupDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        mealName="Bowl"
        entries={makeGroupEntries() as never}
      />
    );

    expect(screen.getByText('food.mealGroup.detailsTitle')).toBeTruthy();
    expect(screen.getByText('Bowl')).toBeTruthy();
    expect(screen.getByText('food.meals.dinner')).toBeTruthy();
    expect(screen.getByText('150')).toBeTruthy();
    expect(container.textContent).toMatch(/1:15\sPM/);
    expect(container.textContent).not.toMatch(/2:00\sPM/);
  });

  it('keeps the portion visible in intuitive eating mode', () => {
    mockIntuitiveEatingMode = true;
    render(
      <MealGroupDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        mealName="Bowl"
        entries={makeGroupEntries() as never}
      />
    );

    expect(screen.getByText('150')).toBeTruthy();
  });

  it('masks only the protein figure of each food in intuitive eating mode', () => {
    mockIntuitiveEatingMode = true;
    render(
      <MealGroupDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        mealName="Bowl"
        entries={makeGroupEntries() as never}
      />
    );

    const calorieNodes = screen.getAllByText('0 kcal');
    const proteinNodes = screen.getAllByText('0common.units.g food.macros.proteinShort');
    expect(calorieNodes).toHaveLength(makeGroupEntries().length);
    expect(proteinNodes).toHaveLength(makeGroupEntries().length);

    for (const node of [...calorieNodes, ...proteinNodes]) {
      expect((node as HTMLElement).style.filter).toContain('blur');
    }
  });

  it('renders with no entries, as it does while closed', () => {
    render(
      <MealGroupDetailsModal
        visible={false}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        mealName=""
        entries={[]}
      />
    );

    expect(screen.queryByText('food.actions.scaleMealPortion')).toBeNull();
  });

  it('opens the details for the tapped ingredient, and the edit sheet only from Edit', () => {
    render(
      <MealGroupDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        mealName="Bowl"
        entries={makeGroupEntries() as never}
      />
    );

    expect(screen.queryByText('food.logDetails.title')).toBeNull();
    fireEvent.click(screen.getByText('Beans'));
    expect(screen.getByText('food.logDetails.title')).toBeTruthy();
    expect(screen.queryByText('log:log-beans')).toBeNull();

    pressEditInFoodDetails();
    expect(screen.getByText('log:log-beans')).toBeTruthy();
  });

  it('calls onSaved and onClose once after saving an ingredient', () => {
    const onClose = jest.fn();
    const onSaved = jest.fn();
    render(
      <MealGroupDetailsModal
        visible
        onClose={onClose}
        onSaved={onSaved}
        mealName="Bowl"
        entries={makeGroupEntries() as never}
      />
    );

    fireEvent.click(screen.getByText('Rice'));
    pressEditInFoodDetails();
    fireEvent.click(screen.getByText('save-edit'));

    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('scales the whole meal with a haptic and no snackbar', async () => {
    const entries = makeGroupEntries();
    const onClose = jest.fn();
    const onSaved = jest.fn();
    (scaleMealNutritionLogsToTotalGrams as jest.Mock).mockResolvedValue(undefined);
    render(
      <MealGroupDetailsModal
        visible
        onClose={onClose}
        onSaved={onSaved}
        mealName="Bowl"
        entries={entries as never}
      />
    );

    fireEvent.click(screen.getByText('food.actions.scaleMealPortion'));
    expect(screen.getByText('initial:150')).toBeTruthy();
    fireEvent.click(screen.getByText('confirm-scale'));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(scaleMealNutritionLogsToTotalGrams).toHaveBeenCalledWith(entries, 300);
    const { useSnackbar } = jest.requireMock('@/context/SnackbarContext');
    expect(useSnackbar().showSnackbar).not.toHaveBeenCalled();
    expect(confirmHaptic).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('reports a failed scale without saving or closing', async () => {
    const onClose = jest.fn();
    const onSaved = jest.fn();
    (scaleMealNutritionLogsToTotalGrams as jest.Mock).mockRejectedValue(new Error('db'));
    render(
      <MealGroupDetailsModal
        visible
        onClose={onClose}
        onSaved={onSaved}
        mealName="Bowl"
        entries={makeGroupEntries() as never}
      />
    );

    fireEvent.click(screen.getByText('food.actions.scaleMealPortion'));
    fireEvent.click(screen.getByText('confirm-scale'));

    await waitFor(() => expect(handleError).toHaveBeenCalled());
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('hides the serving-size button when every ingredient has no weight', () => {
    render(
      <MealGroupDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        mealName="Bowl"
        entries={makeGroupEntries(true) as never}
      />
    );

    expect(screen.queryByText('food.actions.scaleMealPortion')).toBeNull();
  });

  it('opens the increase sheet for the ingredient whose + was pressed', () => {
    render(
      <MealGroupDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        mealName="Bowl"
        entries={makeGroupEntries() as never}
      />
    );

    fireEvent.click(screen.getAllByLabelText('food.increasePortion.rowA11y')[1]);

    expect(screen.getByText('increase:log-beans')).toBeTruthy();
    expect(screen.queryByText('log:log-beans')).toBeNull();
  });

  it('adds to one ingredient and keeps the meal details open', async () => {
    const onClose = jest.fn();
    const onSaved = jest.fn();
    render(
      <MealGroupDetailsModal
        visible
        onClose={onClose}
        onSaved={onSaved}
        mealName="Bowl"
        entries={makeGroupEntries() as never}
      />
    );

    fireEvent.click(screen.getAllByLabelText('food.increasePortion.rowA11y')[0]);
    fireEvent.click(screen.getByText('confirm-increase'));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByText('increase:log-rice')).toBeNull();
    expect(screen.getByText('Bowl')).toBeTruthy();
  });

  it('offers no + for an ingredient with no weight to add to', () => {
    render(
      <MealGroupDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        mealName="Bowl"
        entries={makeGroupEntries(true) as never}
      />
    );

    expect(screen.queryAllByLabelText('food.increasePortion.rowA11y')).toHaveLength(0);
  });

  it.each([
    ['gives the arrow up to the +', false, 0],
    ['ends a row without a + in an arrow', true, 2],
  ])('%s', (_name, zeroWeight, arrows) => {
    render(
      <MealGroupDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        mealName="Bowl"
        entries={makeGroupEntries(zeroWeight) as never}
      />
    );

    expect(screen.queryAllByTestId('ingredient-chevron')).toHaveLength(arrows);
  });
});
