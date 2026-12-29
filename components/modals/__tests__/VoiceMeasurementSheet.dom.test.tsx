import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import {
  VoiceMeasurementSheet,
  type VoiceMeasurement,
} from '@/components/modals/VoiceMeasurementSheet';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';

const mockCreateMetrics = jest.fn();
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { createMetrics: (...args: unknown[]) => mockCreateMetrics(...args) },
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count === undefined ? key : `${key}:${options.count}`,
    i18n: { resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/utils/timezone', () => ({ getTimezoneAt: () => 'UTC' }));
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
jest.mock('platework/src/components/NumericTextField', () => ({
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
jest.mock('platework/src/components/Chip', () => ({
  Chip: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{`add ${label}`}</button>
  ),
}));
jest.mock('platework/src/components/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
  }: {
    accessibilityLabel: string;
    onPress: () => void;
  }) => <button aria-label={accessibilityLabel} onClick={onPress} />,
}));
jest.mock('@/components/modals/VoiceDayField', () => ({
  VoiceDayField: ({ onChange }: { onChange: (day: Date) => void }) => (
    <button onClick={() => onChange(new Date(2026, 10, 20))}>pick-other-day</button>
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
  mockCreateMetrics.mockResolvedValue([]);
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

  it('writes every row in one call on the day said, and nothing before Save', async () => {
    const { onClose } = renderSheet(
      measurement([
        { type: 'chest', cm: 102 },
        { type: 'waist', cm: 84 },
      ])
    );
    expect(mockCreateMetrics).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetrics).toHaveBeenCalledTimes(1);
    expect(mockCreateMetrics).toHaveBeenCalledWith([
      expect.objectContaining({
        type: 'chest',
        unit: 'cm',
        value: 102,
        timezone: 'UTC',
        date: DAY.getTime(),
      }),
      expect.objectContaining({ type: 'waist', unit: 'cm', value: 84, date: DAY.getTime() }),
    ]);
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
    expect(mockCreateMetrics.mock.calls[0][0][0].value).toBeCloseTo(38.1, 5);
    expect(mockCreateMetrics.mock.calls[0][0][0].unit).toBe('cm');
  });

  it('saves the exact centimeters of a field left untouched on an imperial account', async () => {
    mockUnits = 'imperial';
    const { onClose } = renderSheet(measurement([{ type: 'waist', cm: 83.97 }]));

    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetrics.mock.calls[0][0][0].value).toBe(83.97);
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
    expect(mockCreateMetrics).toHaveBeenCalledTimes(1);
    expect(mockCreateMetrics).toHaveBeenCalledWith([expect.objectContaining({ type: 'waist' })]);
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
    expect(mockCreateMetrics).toHaveBeenCalledWith([
      expect.objectContaining({ type: 'neck', value: 38 }),
    ]);
  });

  it('disables Save for an invalid or zero value and writes nothing', () => {
    renderSheet(measurement([{ type: 'waist', cm: 84 }]));

    fireEvent.change(field('waist'), { target: { value: 'abc' } });
    expect((screen.getByText('common.save') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(field('waist'), { target: { value: '0' } });
    expect((screen.getByText('common.save') as HTMLButtonElement).disabled).toBe(true);
    expect(mockCreateMetrics).not.toHaveBeenCalled();
  });

  it('keeps every row when the save fails, so Save can be retried with all of them', async () => {
    mockCreateMetrics.mockRejectedValueOnce(new Error('db'));
    const { onClose } = renderSheet(
      measurement([
        { type: 'chest', cm: 102 },
        { type: 'waist', cm: 84 },
      ])
    );

    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(handleError).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(field('chest').value).toBe('102');
    expect(field('waist').value).toBe('84');

    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetrics).toHaveBeenCalledTimes(2);
    expect(mockCreateMetrics.mock.calls[1][0]).toHaveLength(2);
    expect(showSnackbar).toHaveBeenCalledWith('success', 'voiceInput.command.measurement.saved:2');
  });

  it('writes once when Save is pressed twice before the write finishes', () => {
    mockCreateMetrics.mockReturnValue(new Promise(() => {}));
    renderSheet(measurement([{ type: 'waist', cm: 84 }]));

    fireEvent.click(screen.getByText('common.save'));
    fireEvent.click(screen.getByText('common.save'));

    expect(mockCreateMetrics).toHaveBeenCalledTimes(1);
  });

  it('closes unsaved when dismissed', () => {
    const { onClose } = renderSheet(measurement([{ type: 'waist', cm: 84 }]));

    fireEvent.click(screen.getByText('dismiss'));

    expect(onClose).toHaveBeenCalledWith(false);
    expect(mockCreateMetrics).not.toHaveBeenCalled();
  });

  it('saves the day picked in the calendar instead of the day said', async () => {
    const { onClose } = renderSheet(measurement([{ type: 'waist', cm: 84 }]));

    fireEvent.click(screen.getByText('pick-other-day'));
    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetrics.mock.calls[0][0][0].date).toBe(new Date(2026, 10, 20).getTime());
  });
});
