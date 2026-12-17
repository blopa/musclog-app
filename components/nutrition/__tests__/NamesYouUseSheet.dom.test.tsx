import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { NamesYouUseRow } from '@/components/nutrition/NamesYouUseRow';
import { NamesYouUseSheet } from '@/components/nutrition/NamesYouUseSheet';
import type { FoodAliasesState } from '@/hooks/useFoodAliases';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { handleError } from '@/utils/handleError';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useAppSafeAreaInsets', () => ({
  useAppSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));

const mockAdd = jest.fn();
const mockRemove = jest.fn();
jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: {
    add: (...args: unknown[]) => mockAdd(...args),
    remove: (...args: unknown[]) => mockRemove(...args),
  },
}));
const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/theme/Modal', () => ({
  Modal: ({ visible, children }: { visible?: boolean; children: React.ReactNode }) =>
    visible === false ? null : <>{children}</>,
}));

const FOOD_TARGET = { foodId: 'food-1' };
const MEAL_TARGET = { mealId: 'meal-1' };

function aliasesWith(
  entries: { id: string; key: string; name: string }[],
  ignoredReason: 'archivedMeal' | 'perServing' | null = null,
  hasError = false
): FoodAliasesState {
  return {
    list: { entries, ignoredReason },
    hasError,
    refresh: jest.fn(),
  };
}

function renderSheet(
  overrides: Partial<React.ComponentProps<typeof NamesYouUseSheet>> = {},
  aliases: FoodAliasesState = aliasesWith([])
) {
  const onClose = jest.fn();
  const props = {
    visible: true,
    onClose,
    target: FOOD_TARGET,
    aliases,
    ...overrides,
  };
  const view = render(<NamesYouUseSheet {...props} />);

  return { ...view, onClose, aliases, props };
}

function typeName(text: string) {
  fireEvent.change(screen.getByLabelText('Add a name'), { target: { value: text } });
}

function addButton() {
  return screen.getByText('Add').closest('button') as HTMLButtonElement;
}

function closeButton() {
  return screen
    .getAllByRole('button')
    .find(
      (button) => !button.getAttribute('aria-label') && button.textContent === ''
    ) as HTMLElement;
}

describe('NamesYouUseSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    mockAdd.mockResolvedValue({ ok: true, entry: { id: 'new', key: 'x', name: 'X' } });
    mockRemove.mockResolvedValue(undefined);
  });

  it('shows the food hint when there are no names', () => {
    renderSheet();

    expect(
      screen.getByText('When an estimate says one of these names, the app uses this food.')
    ).toBeTruthy();
  });

  it('shows the meal hint for a meal target', () => {
    renderSheet({ target: MEAL_TARGET });

    expect(
      screen.getByText('When an estimate says one of these names, the app uses this meal.')
    ).toBeTruthy();
  });

  it('renders each remembered name', () => {
    renderSheet(
      {},
      aliasesWith([
        { id: 'a1', key: 'rice', name: 'Rice' },
        { id: 'a2', key: 'arroz', name: 'Arroz' },
      ])
    );

    expect(screen.getByText('Rice')).toBeTruthy();
    expect(screen.getByText('Arroz')).toBeTruthy();
  });

  it('removes a name through its icon button and refreshes', async () => {
    const aliases = aliasesWith([{ id: 'a1', key: 'rice', name: 'Rice' }]);
    renderSheet({}, aliases);

    fireEvent.click(screen.getByRole('button', { name: 'Remove Rice' }));

    await waitFor(() => expect(mockRemove).toHaveBeenCalledWith('a1'));
    await waitFor(() => expect(aliases.refresh).toHaveBeenCalled());
  });

  it.each([
    ['archivedMeal', 'Not used while this meal is archived'],
    ['perServing', 'Not used: this food is counted per serving, not by weight'],
  ] as const)('marks every row as ignored for %s', (reason, text) => {
    renderSheet(
      {},
      aliasesWith(
        [
          { id: 'a1', key: 'rice', name: 'Rice' },
          { id: 'a2', key: 'arroz', name: 'Arroz' },
        ],
        reason
      )
    );

    expect(screen.getAllByText(text)).toHaveLength(2);
  });

  it('adds a name, clears the field and refreshes', async () => {
    const { aliases } = renderSheet();

    typeName('  Brown rice  ');
    fireEvent.click(addButton());

    await waitFor(() => expect(mockAdd).toHaveBeenCalledWith(FOOD_TARGET, 'Brown rice', undefined));
    await waitFor(() => expect(aliases.refresh).toHaveBeenCalled());
    await waitFor(() =>
      expect((screen.getByLabelText('Add a name') as HTMLInputElement).value).toBe('')
    );
  });

  it('does not add while the field is blank', async () => {
    renderSheet();

    fireEvent.click(addButton());
    typeName('   ');
    fireEvent.click(addButton());
    expect(mockAdd).not.toHaveBeenCalled();
    typeName('Rice');
    fireEvent.click(addButton());
    await waitFor(() => expect(mockAdd).toHaveBeenCalledTimes(1));
  });

  it.each([
    ['empty', 'Type a name first.', FOOD_TARGET],
    ['tooLong', 'Use 40 characters or fewer.', FOOD_TARGET],
    ['duplicate', 'This food already has that name.', FOOD_TARGET],
    ['duplicate', 'This meal already has that name.', MEAL_TARGET],
    ['limit', 'You can keep up to 10 names here. Remove one to add another.', FOOD_TARGET],
    ['notFound', 'This item is no longer available.', FOOD_TARGET],
  ] as const)('shows the %s error text', async (reason, text, target) => {
    mockAdd.mockResolvedValueOnce({ ok: false, reason });
    renderSheet({ target });

    typeName('Rice');
    fireEvent.click(addButton());

    expect(await screen.findByText(text)).toBeTruthy();
  });

  it('shows the failure text and reports a thrown error', async () => {
    const error = new Error('boom');
    mockAdd.mockRejectedValueOnce(error);
    renderSheet();

    typeName('Rice');
    fireEvent.click(addButton());

    expect(await screen.findByText("Couldn't save that name. Try again.")).toBeTruthy();
    expect(handleError).toHaveBeenCalledWith(error, expect.any(String), { showSnackbar: false });
  });

  it('clears the error when the text changes', async () => {
    mockAdd.mockResolvedValueOnce({ ok: false, reason: 'notFound' });
    renderSheet();

    typeName('Rice');
    fireEvent.click(addButton());
    await screen.findByText('This item is no longer available.');

    typeName('Rice 2');

    expect(screen.queryByText('This item is no longer available.')).toBeNull();
  });

  it('asks before replacing a name owned by another item, then replaces it on confirm', async () => {
    mockAdd
      .mockResolvedValueOnce({
        ok: false,
        reason: 'taken',
        current: { kind: 'meal', name: 'Chicken bowl' },
      })
      .mockResolvedValueOnce({ ok: true, entry: { id: 'n', key: 'rice', name: 'Rice' } });
    const { aliases } = renderSheet();

    typeName('Rice');
    fireEvent.click(addButton());

    expect(await screen.findByText('Rice already uses Chicken bowl. Replace?')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));

    await waitFor(() =>
      expect(mockAdd).toHaveBeenLastCalledWith(FOOD_TARGET, 'Rice', { replace: true })
    );
    await waitFor(() => expect(aliases.refresh).toHaveBeenCalled());
  });

  it('keeps the typed name when the replacement is cancelled', async () => {
    mockAdd.mockResolvedValueOnce({
      ok: false,
      reason: 'taken',
      current: { kind: 'food', name: 'Rice' },
    });
    renderSheet();

    typeName('Rice');
    fireEvent.click(addButton());
    await screen.findByText('Rice already uses Rice. Replace?');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByText('Rice already uses Rice. Replace?')).toBeNull());
    expect((screen.getByLabelText('Add a name') as HTMLInputElement).value).toBe('Rice');
    expect(mockAdd).toHaveBeenCalledTimes(1);
  });

  it('closes the replace question and shows the reason when the replacement fails', async () => {
    mockAdd
      .mockResolvedValueOnce({
        ok: false,
        reason: 'taken',
        current: { kind: 'meal', name: 'Chicken bowl' },
      })
      .mockResolvedValueOnce({ ok: false, reason: 'notFound' });
    renderSheet();

    typeName('Rice');
    fireEvent.click(addButton());
    await screen.findByText('Rice already uses Chicken bowl. Replace?');

    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));

    await screen.findByText('This item is no longer available.');
    expect(screen.queryByText('Rice already uses Chicken bowl. Replace?')).toBeNull();
  });

  it('closes directly when the field is empty', () => {
    const { onClose } = renderSheet();

    fireEvent.click(closeButton());

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks before closing with typed text', () => {
    const { onClose } = renderSheet();

    typeName('Rice');
    fireEvent.click(closeButton());

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Discard your changes?')).toBeTruthy();
  });

  it('shows the load failure instead of the rows', () => {
    renderSheet({}, aliasesWith([{ id: 'a1', key: 'rice', name: 'Rice' }], null, true));

    expect(screen.getByText("Couldn't load the names. Try again.")).toBeTruthy();
    expect(screen.queryByText('Rice')).toBeNull();
  });
});

describe('NamesYouUseRow', () => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
  });

  it('shows the count and calls onEdit', () => {
    const onEdit = jest.fn();
    render(<NamesYouUseRow count={2} onEdit={onEdit} />);

    const row = screen.getByTestId('names-you-use-row');
    expect(within(row).getByText('2 names')).toBeTruthy();

    fireEvent.click(row);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('shows no subtitle while the count is unknown', () => {
    render(<NamesYouUseRow count={null} onEdit={jest.fn()} />);

    expect(screen.queryByText(/names$/)).toBeNull();
    expect(screen.queryByText(/name$/)).toBeNull();
  });
});
