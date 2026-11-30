import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import {
  VoiceMeasurementSheet,
  type VoiceMeasurement,
} from '@/components/modals/VoiceMeasurementSheet';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';

const mockCreateMetric = jest.fn();
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { createMetric: (...args: unknown[]) => mockCreateMetric(...args) },
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count === undefined ? key : `${key}:${options.count}`,
    i18n: { resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/utils/timezone', () => ({ getCurrentTimezone: () => 'UTC' }));
let mockUnits: 'metric' | 'imperial' = 'metric';
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits }),
}));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    title,
    footer,
    children,
    onClose,
  }: {
    title: string;
    footer: React.ReactNode;
    children: React.ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <h2>{title}</h2>
      <button onClick={onClose}>dismiss</button>
      {children}
      {footer}
    </div>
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
jest.mock('@/components/theme/NumericTextField', () => ({
  NumericTextField: ({
    value,
    onChangeText,
    accessibilityLabel,
  }: {
    value: string;
    onChangeText: (text: string) => void;
    accessibilityLabel: string;
  }) => (
    <input
      aria-label={accessibilityLabel}
      value={value}
      onChange={(event) => onChangeText(event.target.value)}
    />
  ),
}));
jest.mock('@/components/theme/Chip', () => ({
  Chip: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{`add ${label}`}</button>
  ),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
  }: {
    accessibilityLabel: string;
    onPress: () => void;
  }) => <button aria-label={accessibilityLabel} onClick={onPress} />,
}));
jest.mock('@/components/theme/SegmentedControl', () => ({
  SegmentedControl: ({
    options,
    onValueChange,
  }: {
    options: { value: string; label: string }[];
    onValueChange: (value: string) => void;
  }) => (
    <div>
      {options.map((option) => (
        <button key={option.value} onClick={() => onValueChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  ),
}));

const DAY = new Date(2026, 10, 26);

function measurement(entries: VoiceMeasurement['entries'] = []): VoiceMeasurement {
  return { kind: 'logMeasurement', day: DAY, entries };
}

function renderSheet(value: VoiceMeasurement) {
  const onClose = jest.fn();
  render(<VoiceMeasurementSheet measurement={value} onClose={onClose} />);

  return { onClose };
}

const field = (part: string) =>
  screen.getByLabelText(`bodyMetrics.metrics.${part}`) as HTMLInputElement;

beforeEach(() => {
  jest.clearAllMocks();
  mockUnits = 'metric';
  mockCreateMetric.mockResolvedValue(undefined);
});

describe('VoiceMeasurementSheet', () => {
  it('shows one row per entry in centimeters on a metric account', () => {
    renderSheet(
      measurement([
        { type: 'chest', cm: 102 },
        { type: 'waist', cm: 84.5 },
      ])
    );

    expect(field('chest').value).toBe('102');
    expect(field('waist').value).toBe('84.5');
    expect(screen.getAllByText('cm')).toHaveLength(2);
    expect(screen.getByText('voiceInput.command.measurement.hint')).toBeTruthy();
  });

  it('writes one cm metric per row on the day said, and nothing before Save', async () => {
    const { onClose } = renderSheet(
      measurement([
        { type: 'chest', cm: 102 },
        { type: 'waist', cm: 84 },
      ])
    );
    expect(mockCreateMetric).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetric).toHaveBeenCalledTimes(2);
    expect(mockCreateMetric).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        type: 'chest',
        unit: 'cm',
        value: 102,
        timezone: 'UTC',
        date: DAY.getTime(),
      })
    );
    expect(mockCreateMetric).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ type: 'waist', unit: 'cm', value: 84 })
    );
    expect(showSnackbar).toHaveBeenCalledWith('success', 'voiceInput.command.measurement.saved:2');
  });

  it('shows inches on an imperial account and saves a typed 15 in as 38.1 cm', async () => {
    mockUnits = 'imperial';
    const { onClose } = renderSheet(measurement([{ type: 'arms', cm: 40 }]));
    expect(screen.getByText('in')).toBeTruthy();
    expect(Number(field('arms').value)).toBeCloseTo(15.75, 2);

    fireEvent.change(field('arms'), { target: { value: '15' } });
    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetric.mock.calls[0][0].value).toBeCloseTo(38.1, 5);
    expect(mockCreateMetric.mock.calls[0][0].unit).toBe('cm');
  });

  it('saves the exact centimeters of a field left untouched on an imperial account', async () => {
    mockUnits = 'imperial';
    const { onClose } = renderSheet(measurement([{ type: 'waist', cm: 83.97 }]));

    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetric.mock.calls[0][0].value).toBe(83.97);
  });

  it('removes a row and saves only the others', async () => {
    const { onClose } = renderSheet(
      measurement([
        { type: 'chest', cm: 102 },
        { type: 'waist', cm: 84 },
      ])
    );

    fireEvent.click(screen.getAllByLabelText('voiceInput.command.measurement.remove')[0]);
    await waitFor(() => expect(screen.queryByLabelText('bodyMetrics.metrics.chest')).toBeNull());
    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetric).toHaveBeenCalledTimes(1);
    expect(mockCreateMetric).toHaveBeenCalledWith(expect.objectContaining({ type: 'waist' }));
  });

  it('starts empty with a note, adds a part from its chip and disables Save until it has a value', async () => {
    const { onClose } = renderSheet(measurement());
    expect(screen.getByText('voiceInput.command.measurement.empty')).toBeTruthy();
    expect((screen.getByText('common.save') as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByText('add bodyMetrics.metrics.neck'));
    expect((screen.getByText('common.save') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(field('neck'), { target: { value: '38' } });
    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetric).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'neck', value: 38 })
    );
  });

  it('disables Save for an invalid or zero value and writes nothing', () => {
    renderSheet(measurement([{ type: 'waist', cm: 84 }]));

    fireEvent.change(field('waist'), { target: { value: 'abc' } });
    expect((screen.getByText('common.save') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(field('waist'), { target: { value: '0' } });
    expect((screen.getByText('common.save') as HTMLButtonElement).disabled).toBe(true);
    expect(mockCreateMetric).not.toHaveBeenCalled();
  });

  it('keeps the sheet open on a failure and retries only the rows not yet saved', async () => {
    mockCreateMetric.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('db'));
    const { onClose } = renderSheet(
      measurement([
        { type: 'chest', cm: 102 },
        { type: 'waist', cm: 84 },
      ])
    );

    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(handleError).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('bodyMetrics.metrics.chest')).toBeNull();

    mockCreateMetric.mockResolvedValue(undefined);
    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetric).toHaveBeenCalledTimes(3);
    expect(mockCreateMetric.mock.calls[2][0].type).toBe('waist');
  });

  it('closes unsaved when dismissed', () => {
    const { onClose } = renderSheet(measurement([{ type: 'waist', cm: 84 }]));

    fireEvent.click(screen.getByText('dismiss'));

    expect(onClose).toHaveBeenCalledWith(false);
    expect(mockCreateMetric).not.toHaveBeenCalled();
  });
});
