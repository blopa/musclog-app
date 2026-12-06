import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import AddUserMetricEntryModal from '@/components/modals/AddUserMetricEntryModal';

let mockUnits: 'metric' | 'imperial' = 'metric';
const mockCreateMetrics = jest.fn();

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatDecimal: (value: number) => String(value),
    formatInteger: (value: number) => String(value),
  }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { createMetrics: (...args: unknown[]) => mockCreateMetrics(...args) },
}));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/PagerView/PagerView', () => ({
  PagerView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/cards/MoodSelectorCard', () => ({
  MoodSelectorCard: ({ onChange }: { onChange: (value: number) => void }) => (
    <button onClick={() => onChange(4)}>pick mood</button>
  ),
}));
jest.mock('@/components/theme/SegmentedControl', () => ({ SegmentedControl: () => null }));
jest.mock('@/components/theme/Chip', () => ({
  Chip: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
  }) => (
    <input
      aria-label={label}
      value={value}
      onChange={(event) => onChangeText(event.target.value)}
    />
  ),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    footer,
    children,
  }: {
    footer: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/TimePickerInput', () => ({ TimePickerInput: () => null }));
jest.mock('@/components/modals/TimePickerModal', () => ({ TimePickerModal: () => null }));

const SAVE = 'bodyMetrics.addEntry.saveEntry';

function renderModal() {
  const onSave = jest.fn();
  const onClose = jest.fn();
  render(<AddUserMetricEntryModal visible onClose={onClose} onSave={onSave} />);

  return { onSave, onClose };
}

function pressWeightIncrease() {
  fireEvent.click(screen.getAllByLabelText('common.a11y.increase')[0]);
}

async function pressSave() {
  await act(async () => {
    fireEvent.click(screen.getByText(SAVE));
  });
}

beforeEach(() => {
  mockUnits = 'metric';
  mockCreateMetrics.mockReset();
  mockCreateMetrics.mockResolvedValue([]);
});

describe('AddUserMetricEntryModal', () => {
  it('cannot be saved until something was changed', () => {
    renderModal();

    expect((screen.getByText(SAVE) as HTMLButtonElement).disabled).toBe(true);
    expect(mockCreateMetrics).not.toHaveBeenCalled();
  });

  it('saves only the metric that was changed', async () => {
    renderModal();

    pressWeightIncrease();
    await pressSave();

    expect(mockCreateMetrics).toHaveBeenCalledTimes(1);
    const [rows] = mockCreateMetrics.mock.calls[0];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: 'weight', unit: 'kg' });
    expect(rows[0].value).toBeCloseTo(70.1, 5);
  });

  it('saves the mood alone when only the mood was picked', async () => {
    renderModal();

    fireEvent.click(screen.getByText('pick mood'));
    await pressSave();

    const [rows] = mockCreateMetrics.mock.calls[0];
    expect(rows).toEqual([expect.objectContaining({ type: 'mood', value: 4 })]);
  });

  it('stores an imperial weight in kilograms', async () => {
    mockUnits = 'imperial';
    renderModal();

    pressWeightIncrease();
    await pressSave();

    const [rows] = mockCreateMetrics.mock.calls[0];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: 'weight', unit: 'kg' });
    expect(rows[0].value).toBeCloseTo((154.3 + 1) * 0.45359237, 1);
  });

  it('passes the note on to the rows it saves', async () => {
    renderModal();

    pressWeightIncrease();
    fireEvent.change(screen.getAllByLabelText('bodyMetrics.addEntry.note')[0], {
      target: { value: ' fasted ' },
    });
    await pressSave();

    const [rows] = mockCreateMetrics.mock.calls[0];
    expect(rows[0].note).toBe('fasted');
  });

  it('closes after a successful save', async () => {
    const { onClose, onSave } = renderModal();
    pressWeightIncrease();
    await pressSave();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('keeps the modal open when saving throws', async () => {
    mockCreateMetrics.mockRejectedValue(new Error('write failed'));
    const { onClose, onSave } = renderModal();

    pressWeightIncrease();
    await pressSave();

    expect(onClose).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });
});
