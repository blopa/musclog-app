import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import AddUserMetricEntryModal from '@/components/modals/AddUserMetricEntryModal';

let mockUnits: 'metric' | 'imperial' = 'metric';
const mockCreateMetrics = jest.fn();
const mockGetLatestWeightKg = jest.fn();
const mockGetLatestHeightCm = jest.fn();
const mockGetLatest = jest.fn();

jest.mock('@/components/modals/DiscardChangesModal', () => ({ DiscardChangesModal: () => null }));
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
  UserMetricService: {
    createMetrics: (...args: unknown[]) => mockCreateMetrics(...args),
    getLatestWeightKg: () => mockGetLatestWeightKg(),
    getLatestHeightCm: () => mockGetLatestHeightCm(),
    getLatest: (type: string) => mockGetLatest(type),
  },
}));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/PagerView/PagerView', () => ({
  PagerView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/cards/MoodSelectorCard', () => ({
  MoodSelectorCard: ({ onChange }: { onChange: (value: number) => void }) => (
    <button onClick={() => onChange(4)}>pick mood</button>
  ),
}));
jest.mock('platework/src/components/SegmentedControl', () => ({ SegmentedControl: () => null }));
jest.mock('platework/src/components/Chip', () => ({
  Chip: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/Button', () => ({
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
jest.mock('platework/src/components/TextInput', () => ({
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
jest.mock('@/components/modals/HeightPickerModal', () => ({
  HeightPickerModal: ({
    visible,
    onHeightSelect,
    onClose,
  }: {
    visible: boolean;
    onHeightSelect: (inches: number) => void;
    onClose: () => void;
  }) =>
    visible ? (
      <div>
        <button
          onClick={() => {
            onHeightSelect(70);
            onClose();
          }}
        >
          pick-70-in
        </button>
        <button
          onClick={() => {
            onHeightSelect(24);
            onClose();
          }}
        >
          pick-24-in
        </button>
      </div>
    ) : null,
}));

const SAVE = 'bodyMetrics.addEntry.saveEntry';

function renderModal() {
  const onSave = jest.fn();
  const onClose = jest.fn();
  render(<AddUserMetricEntryModal visible onClose={onClose} onSave={onSave} />);

  return { onSave, onClose };
}

function pressWeightIncrease() {
  fireEvent.click(screen.getAllByLabelText('common.increaseValue')[0]);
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
  mockGetLatestWeightKg.mockReset();
  mockGetLatestWeightKg.mockResolvedValue(null);
  mockGetLatestHeightCm.mockReset();
  mockGetLatestHeightCm.mockResolvedValue(null);
  mockGetLatest.mockReset();
  mockGetLatest.mockResolvedValue(null);
});

describe('AddUserMetricEntryModal', () => {
  it('cannot be saved until something was changed', () => {
    renderModal();

    expect((screen.getByText(SAVE) as HTMLButtonElement).disabled).toBe(true);
    expect(mockCreateMetrics).not.toHaveBeenCalled();
  });

  it('renders no time field, because the entry is saved on the day only', () => {
    renderModal();

    expect(screen.queryByText('bodyMetrics.addEntry.time')).toBeNull();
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
    expect(rows[0].value).toBeCloseTo((154.3 + 0.1) * 0.45359237, 1);
  });

  it('prefills the weight from the latest reading and steps from it', async () => {
    mockGetLatestWeightKg.mockResolvedValue(80);
    renderModal();

    await waitFor(() => expect(screen.getAllByText(/^80/).length).toBeGreaterThan(0));
    pressWeightIncrease();
    await pressSave();

    const [rows] = mockCreateMetrics.mock.calls[0];
    expect(rows[0].value).toBeCloseTo(80.1, 5);
  });

  it('stores a typed imperial weight in kilograms', async () => {
    mockUnits = 'imperial';
    renderModal();

    fireEvent.click(screen.getAllByText(/^154\.3/)[0]);
    const input = screen.getAllByDisplayValue('154.3')[0];
    fireEvent.change(input, { target: { value: '173.1' } });
    await pressSave();

    const [rows] = mockCreateMetrics.mock.calls[0];
    expect(rows).toHaveLength(1);
    expect(rows[0].value).toBeCloseTo(173.1 * 0.45359237, 5);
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

  it('refuses a weight out of range and clears the error once it is corrected', async () => {
    renderModal();

    fireEvent.click(screen.getAllByText(/^70/)[0]);
    fireEvent.change(screen.getAllByDisplayValue('70')[0], { target: { value: '20' } });
    await pressSave();

    expect(mockCreateMetrics).not.toHaveBeenCalled();
    expect(screen.getAllByText('common.bodyRange').length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByText(/^20/)[0]);
    fireEvent.change(screen.getAllByDisplayValue('20')[0], { target: { value: '70' } });

    expect(screen.queryAllByText('common.bodyRange')).toHaveLength(0);
    await pressSave();

    expect(mockCreateMetrics).toHaveBeenCalledTimes(1);
  });

  it('refuses body fat outside 5-60% and saves valid body fat values', async () => {
    const setBodyFat = (current: string, next: string) => {
      const open = screen.queryAllByDisplayValue(current);
      if (open.length === 0) {
        fireEvent.click(screen.getAllByText(current)[0]);
      }
      fireEvent.change(screen.getAllByDisplayValue(current)[0], { target: { value: next } });
    };

    renderModal();

    setBodyFat('15', '80');
    await pressSave();

    expect(mockCreateMetrics).not.toHaveBeenCalled();
    expect(screen.getAllByText('common.bodyRange').length).toBeGreaterThan(0);

    setBodyFat('80', '4');
    await pressSave();

    expect(mockCreateMetrics).not.toHaveBeenCalled();
    expect(screen.getAllByText('common.bodyRange').length).toBeGreaterThan(0);

    let current = '4';
    for (const valid of ['5', '60', '18.5']) {
      mockCreateMetrics.mockClear();
      setBodyFat(current, valid);
      expect(screen.queryAllByText('common.bodyRange')).toHaveLength(0);
      await pressSave();

      expect(mockCreateMetrics).toHaveBeenCalledTimes(1);
      expect(mockCreateMetrics.mock.calls[0][0]).toEqual([
        expect.objectContaining({ type: 'body_fat', value: Number(valid), unit: '%' }),
      ]);
      current = valid;
    }
  });

  it('uses the ft + in picker for height in imperial mode and saves the metric cm value', async () => {
    mockUnits = 'imperial';
    renderModal();

    expect(screen.queryByText('66.9')).toBeNull();
    fireEvent.click(screen.getByText('5 ft 7 in'));
    fireEvent.click(screen.getByText('pick-70-in'));

    expect(screen.getByText('5 ft 10 in')).toBeTruthy();
    await pressSave();

    expect(mockCreateMetrics).toHaveBeenCalledTimes(1);
    const [rows] = mockCreateMetrics.mock.calls[0];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: 'height', unit: 'cm' });
    expect(rows[0].value).toBeCloseTo(70 * 2.54, 4);
  });

  it('refuses an out-of-range imperial height from the picker', async () => {
    mockUnits = 'imperial';
    renderModal();

    fireEvent.click(screen.getByText('5 ft 7 in'));
    fireEvent.click(screen.getByText('pick-24-in'));
    await pressSave();

    expect(mockCreateMetrics).not.toHaveBeenCalled();
    expect(screen.getAllByText('common.bodyRange').length).toBeGreaterThan(0);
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

describe('AddUserMetricEntryModal measuring copy', () => {
  it('keeps the opacity-zero measuring copy out of the tab order and the accessibility tree', () => {
    renderModal();
    const hiddenCopies = Array.from(document.querySelectorAll<HTMLElement>('div')).filter(
      (element) => element.style.opacity === '0'
    );

    expect(hiddenCopies.length).toBeGreaterThan(0);
    for (const copy of hiddenCopies) {
      expect(copy.hasAttribute('inert')).toBe(true);
      expect(copy.getAttribute('aria-hidden')).toBe('true');
    }
  });
});
