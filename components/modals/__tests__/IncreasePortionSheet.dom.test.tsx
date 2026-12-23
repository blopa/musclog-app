import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { IncreasePortionSheet } from '@/components/modals/IncreasePortionSheet';
import type { ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import { NutritionService } from '@/database/services/NutritionService';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';

const mockSettings = { units: 'metric', intuitiveEatingMode: false, energyUnit: 'kcal' };

const TEMPLATES: Record<string, string> = {
  'food.increasePortion.title': 'Increase portion',
  'food.increasePortion.subtitle': '{{name}} · {{amount}} logged',
  'food.increasePortion.amountLabel': 'Amount to add',
  'food.increasePortion.halfAgain': 'Half again (+{{amount}})',
  'food.increasePortion.sameAgain': 'Same again (+{{amount}})',
  'food.increasePortion.portionChip': '+{{portion}}',
  'food.increasePortion.addingCaption': 'Adding {{amount}}',
  'food.increasePortion.nowRow': 'Now',
  'food.increasePortion.newTotalRow': 'New total',
  'food.macros.proteinShort': 'P',
  'food.macros.carbsShort': 'C',
  'food.macros.fatShort': 'F',
  'food.increasePortion.confirm': 'Add {{amount}}',
  'food.increasePortion.confirmEmpty': 'Add',
  'food.macroValueFormat': '{{value}}{{unit}} {{label}}',
  'food.macros.protein': 'Protein',
  'food.macros.carbs': 'Carbs',
  'food.macros.fat': 'Fat',
  'food.macros.fiber': 'Fiber',
  'portionSizes.portionWithValueUnit': '{{name}} ({{value}} {{unit}})',
  'common.units.g': 'g',
  'common.energyUnit.kcal': 'kcal',
  'food.unitGrams': 'g',
  'food.unitOz': 'oz',
  'common.cancel': 'Cancel',
  'common.increaseValue': 'Increase',
  'common.decreaseValue': 'Decrease',
  'food.foodDetails.serving': 'serving',
  'food.volume.units.ml': 'ml',
};

function translate(key: string, options?: Record<string, string>) {
  const template = TEMPLATES[key] ?? key;

  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(options?.[name] ?? ''));
}

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = {
    t: (key: string, options?: Record<string, string>) =>
      (jest.requireActual('react') && mockTranslate)(key, options),
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  };

  return { useTranslation: () => value };
});
const mockTranslate = translate;
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { increaseNutritionLogAmount: jest.fn() },
}));
jest.mock('@/utils/feedbackHaptics', () => ({
  confirmHaptic: jest.fn(),
  selectionHaptic: jest.fn(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/utils/flushLoadingPaint', () => ({ flushLoadingPaint: () => Promise.resolve() }));
jest.mock('@/hooks/useFoodPortions', () => ({
  FoodPortionUtils: {
    sortPortions: (portions: unknown[]) => portions,
  },
}));
jest.mock('@/components/BottomPopUp', () => {
  function MockBottomPopUp({
    visible,
    title,
    subtitle,
    footer,
    children,
  }: {
    visible: boolean;
    title: string;
    subtitle?: string;
    footer?: React.ReactNode;
    children?: React.ReactNode;
  }) {
    return visible ? (
      <div>
        <h1>{title}</h1>
        <p data-testid="subtitle">{subtitle}</p>
        {children}
        {footer}
      </div>
    ) : null;
  }

  return { BottomPopUp: MockBottomPopUp };
});
jest.mock('@/components/cards/FoodInfoCard', () => {
  function MockCard({
    food,
    signed,
    intuitiveMode,
    showName,
    showChart,
  }: {
    food: {
      name: string;
      category: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
    };
    signed?: boolean;
    intuitiveMode?: boolean;
    showName?: boolean;
    showChart?: boolean;
  }) {
    return (
      <div>
        <span data-testid="caption">{food.category}</span>
        <span data-testid="card-signed">{String(signed)}</span>
        <span data-testid="card-calories">{food.calories}</span>
        <span data-testid="card-fat">{food.fat}</span>
        <span data-testid="card-fiber">{String(food.fiber)}</span>
        <span data-testid="card-intuitive">{String(intuitiveMode)}</span>
        <span data-testid="card-show-name">{String(showName)}</span>
        <span data-testid="card-show-chart">{String(showChart)}</span>
      </div>
    );
  }

  return { FoodInfoCard: MockCard };
});
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="totals">{children}</div>
  ),
}));

type EntryOptions = {
  log?: Record<string, unknown>;
  gramWeight?: number;
  portions?: { id: string; name: string; gramWeight: number }[];
  displayAmount?: { value: number; unit: string };
  nutrients?: Partial<ResolvedLogEntry['nutrients']>;
};

function makeEntry(options: EntryOptions = {}): ResolvedLogEntry {
  return {
    log: {
      id: 'log-1',
      amount: 60,
      snapshotBasis: 'per_100g',
      getDisplayAmount: () => Promise.resolve(options.displayAmount ?? { value: 60, unit: 'g' }),
      ...options.log,
    },
    food: options.portions ? { getPortionsAsync: () => Promise.resolve(options.portions) } : null,
    nutrients: {
      calories: 228,
      protein: 4.5,
      carbs: 50.4,
      fat: 0.5,
      fiber: 0,
      alcohol: 0,
      ...options.nutrients,
    },
    gramWeight: options.gramWeight ?? 60,
    displayName: 'Corn flakes',
  } as unknown as ResolvedLogEntry;
}

function renderSheet(entry: ResolvedLogEntry) {
  const onClose = jest.fn();
  const onIncreased = jest.fn();
  render(
    <IncreasePortionSheet visible entry={entry} onClose={onClose} onIncreased={onIncreased} />
  );

  return {
    onClose,
    onIncreased,
    onConfirm: NutritionService.increaseNutritionLogAmount as jest.Mock,
  };
}

function typeAmount(value: string) {
  fireEvent.change(screen.getByRole('textbox'), { target: { value } });
}

function confirmButton() {
  return screen.getByRole('button', { name: /^Add/ });
}

beforeEach(() => {
  jest.clearAllMocks();
  (NutritionService.increaseNutritionLogAmount as jest.Mock).mockResolvedValue(undefined);
  mockSettings.units = 'metric';
  mockSettings.intuitiveEatingMode = false;
});

describe('IncreasePortionSheet', () => {
  it('previews a typed addition for a mass entry and confirms it', async () => {
    const { onConfirm } = renderSheet(makeEntry());

    expect(screen.getByTestId('subtitle').textContent).toBe('Corn flakes · 60 g logged');
    typeAmount('17');

    expect(confirmButton().textContent).toContain('Add 17 g');
    expect(screen.getByTestId('caption').textContent).toBe('Adding 17 g');
    expect(screen.getByTestId('card-signed').textContent).toBe('true');
    expect(screen.getByTestId('card-calories').textContent).toBe('65');
    expect(screen.getByTestId('card-fiber').textContent).toBe('undefined');
    expect(screen.getByTestId('card-intuitive').textContent).toBe('false');
    expect(screen.getByTestId('card-show-name').textContent).toBe('false');
    expect(screen.getByTestId('card-show-chart').textContent).toBe('false');
    const totals = within(screen.getByTestId('totals'));
    expect(totals.getByText('Now')).toBeTruthy();
    expect(totals.getByText('60 g')).toBeTruthy();
    expect(totals.getByText('228')).toBeTruthy();
    expect(totals.getByText('New total')).toBeTruthy();
    expect(totals.getByText('77 g')).toBeTruthy();
    expect(totals.getByText('293')).toBeTruthy();

    fireEvent.click(confirmButton());
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('log-1', 17));
  });

  it('converts ounces typed in imperial mode to grams', async () => {
    mockSettings.units = 'imperial';
    const { onConfirm } = renderSheet(makeEntry());

    typeAmount('1');

    expect(confirmButton().textContent).toContain('oz');
    fireEvent.click(confirmButton());
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(onConfirm.mock.calls[0][1]).toBeCloseTo(28.35, 1);
  });

  it('adds the same amount again from a quick chip', async () => {
    const { onConfirm } = renderSheet(makeEntry());

    fireEvent.click(screen.getByText('Same again (+60 g)'));

    expect(confirmButton().textContent).toContain('Add 60 g');
    fireEvent.click(confirmButton());
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('log-1', 60));
  });

  it('keeps confirm disabled at zero and adds nothing to the total', () => {
    const { onConfirm } = renderSheet(makeEntry());

    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByTestId('caption').textContent).toBe('Adding 0 g');
    expect(screen.getByTestId('card-calories').textContent).toBe('0');
    expect(within(screen.getByTestId('totals')).getAllByText('60 g')).toHaveLength(2);
  });

  it('steps a per-serving entry by half a serving in its portion name', async () => {
    const { onConfirm } = renderSheet(
      makeEntry({
        log: { amount: 1, snapshotBasis: 'per_serving' },
        gramWeight: 0,
        displayAmount: { value: 1, unit: 'slice' },
      })
    );

    await waitFor(() => expect(screen.getByTestId('subtitle').textContent).toContain('1 slice'));
    fireEvent.click(screen.getByLabelText('Increase'));

    expect(confirmButton().textContent).toContain('0.5 slice');
    fireEvent.click(confirmButton());
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('log-1', 0.5));
  });

  it('adds in the unit the volume was entered in', async () => {
    const { onConfirm } = renderSheet(
      makeEntry({
        log: { amount: 258, enteredUnit: 'ml', enteredAmount: 250 },
        gramWeight: 258,
      })
    );

    typeAmount('100');

    expect(confirmButton().textContent).toContain('Add 100 ml');
    fireEvent.click(confirmButton());
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('log-1', 100));
  });

  it('reports the save, buzzes and tells the owner once it went through', async () => {
    const { onConfirm, onIncreased, onClose } = renderSheet(makeEntry());

    typeAmount('10');
    fireEvent.click(confirmButton());

    await waitFor(() => expect(onIncreased).toHaveBeenCalledTimes(1));
    expect(onConfirm).toHaveBeenCalledWith('log-1', 10);
    expect(confirmHaptic).toHaveBeenCalledTimes(1);
    expect(handleError).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stays open, reports the error and re-enables confirm when saving fails', async () => {
    const failure = new Error('nope');
    const { onConfirm, onIncreased, onClose } = renderSheet(makeEntry());
    onConfirm.mockRejectedValue(failure);

    typeAmount('10');
    fireEvent.click(confirmButton());

    await waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(failure, 'IncreasePortionSheet.increase', {
      snackbarMessage: 'food.increasePortion.error',
    });
    await waitFor(() => expect((confirmButton() as HTMLButtonElement).disabled).toBe(false));
    expect(onIncreased).not.toHaveBeenCalled();
    expect(confirmHaptic).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps a half-typed decimal while the amount follows it', () => {
    mockSettings.units = 'imperial';
    renderSheet(makeEntry());

    typeAmount('1.');

    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('1.');
    expect(screen.getByTestId('caption').textContent).toContain('1 oz');
  });

  it('shows a chosen chip amount in the field being edited', () => {
    renderSheet(makeEntry());

    typeAmount('3');
    fireEvent.click(screen.getByText('Same again (+60 g)'));

    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('60');
  });

  it('hides the energy and macro figures in intuitive eating mode', () => {
    mockSettings.intuitiveEatingMode = true;
    renderSheet(makeEntry());

    typeAmount('17');

    const totals = within(screen.getByTestId('totals'));
    expect(screen.getByTestId('caption').textContent).toBe('Adding 17 g');
    expect(screen.getByTestId('card-intuitive').textContent).toBe('true');
    expect(totals.getByText('77 g')).toBeTruthy();
    expect(totals.queryByText('kcal')).toBeNull();
    expect(totals.queryByText('293')).toBeNull();
  });

  it("offers the food's own portion as a chip", async () => {
    renderSheet(
      makeEntry({ gramWeight: 100, portions: [{ id: 'p1', name: 'slice', gramWeight: 30 }] })
    );

    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(await screen.findByText('+slice (30 g)'));

    expect(confirmButton().textContent).toContain('Add 30 g');
  });

  it('opens with an empty field and goes back to the current total when it is cleared', () => {
    const { onConfirm } = renderSheet(makeEntry());

    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('');
    typeAmount('17');
    typeAmount('');
    fireEvent.click(confirmButton());

    expect(screen.getByTestId('caption').textContent).toBe('Adding 0 g');
    expect(confirmButton().textContent).toBe('Add');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('focuses the field once the menu that opened the sheet has closed', () => {
    jest.useFakeTimers();
    try {
      renderSheet(makeEntry());
      const field = screen.getByRole('textbox');

      expect(document.activeElement).not.toBe(field);
      act(() => {
        jest.advanceTimersByTime(500);
      });

      expect(document.activeElement).toBe(field);
    } finally {
      jest.useRealTimers();
    }
  });

  it('steps from the amount a chip chose and never below zero', () => {
    renderSheet(makeEntry());

    fireEvent.click(screen.getByLabelText('Decrease'));
    expect(screen.getByTestId('caption').textContent).toBe('Adding 0 g');

    fireEvent.click(screen.getByText('Same again (+60 g)'));
    fireEvent.click(screen.getByLabelText('Increase'));

    expect(confirmButton().textContent).toContain('Add 65 g');
  });

  it('steps by half an ounce in imperial mode', () => {
    mockSettings.units = 'imperial';
    renderSheet(makeEntry());

    fireEvent.click(screen.getByLabelText('Increase'));

    expect(confirmButton().textContent).toContain('Add 0.5 oz');
  });

  it('shows what is added as the difference between the rounded figures', () => {
    renderSheet(makeEntry({ gramWeight: 120, nutrients: { calories: 106.8, fat: 0.36 } }));

    typeAmount('60');

    const totals = within(screen.getByTestId('totals'));
    expect(screen.getByTestId('card-calories').textContent).toBe('53');
    expect(Number(screen.getByTestId('card-fat').textContent)).toBeCloseTo(0.1, 5);
    expect(totals.getByText('107')).toBeTruthy();
    expect(totals.getByText('160')).toBeTruthy();
    expect(totals.getByText('0.4')).toBeTruthy();
    expect(totals.getByText('0.5')).toBeTruthy();
  });
});
