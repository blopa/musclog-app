import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { VoiceBodyFatSheet, type VoiceBodyFat } from '@/components/modals/VoiceBodyFatSheet';

const mockCreateMetric = jest.fn();
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { createMetric: (...args: unknown[]) => mockCreateMetric(...args) },
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
let mockLocale = 'en-US';
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { resolvedLanguage: mockLocale } }),
}));
jest.mock('@/utils/timezone', () => ({ getTimezoneAt: () => 'UTC' }));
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
jest.mock('@/components/modals/VoiceDayField', () => ({
  VoiceDayField: ({ onChange }: { onChange: (day: Date) => void }) => (
    <button onClick={() => onChange(new Date(2026, 10, 20))}>pick-other-day</button>
  ),
}));

const DAY = new Date(2026, 10, 26);

function bodyFat(overrides: Partial<VoiceBodyFat> = {}): VoiceBodyFat {
  return { kind: 'logBodyFat', day: DAY, percentage: 18.5, ...overrides };
}

function renderSheet(value: VoiceBodyFat = bodyFat()) {
  const onClose = jest.fn();
  render(<VoiceBodyFatSheet bodyFat={value} onClose={onClose} />);

  return { onClose };
}

const field = () => screen.getByLabelText('bodyMetrics.metrics.bodyFat') as HTMLInputElement;

beforeEach(() => {
  jest.clearAllMocks();
  mockCreateMetric.mockResolvedValue(undefined);
});

describe('VoiceBodyFatSheet', () => {
  it('saves one percentage on the selected day', async () => {
    const { onClose } = renderSheet(bodyFat({ percentage: 18.5 }));
    expect(field().value).toBe('18.5');
    fireEvent.click(screen.getByText('pick-other-day'));
    fireEvent.click(screen.getByText('common.save'));
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetric).toHaveBeenCalledTimes(1);
    expect(mockCreateMetric).toHaveBeenCalledWith({
      type: 'body_fat',
      value: 18.5,
      unit: '%',
      date: new Date(2026, 10, 20).getTime(),
      timezone: 'UTC',
    });
  });

  it('accepts localized decimals and enforces the 5-60% range', async () => {
    mockLocale = 'de-DE';
    const { onClose } = renderSheet(bodyFat({ percentage: null }));
    const save = screen.getByText('common.save') as HTMLButtonElement;
    for (const value of ['', 'abc']) {
      fireEvent.change(field(), { target: { value } });
      expect(save.disabled).toBe(true);
    }
    for (const value of ['0', '4,9', '60,1', '80', '101']) {
      fireEvent.change(field(), { target: { value } });
      expect(save.disabled).toBe(true);
      expect(screen.getByText('common.bodyRange', { exact: false })).toBeTruthy();
    }
    for (const value of ['5', '18,5', '60']) {
      fireEvent.change(field(), { target: { value } });
      expect(save.disabled).toBe(false);
      expect(screen.queryByText('common.bodyRange', { exact: false })).toBeNull();
    }
    fireEvent.change(field(), { target: { value: '18,5' } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    expect(mockCreateMetric.mock.calls[0][0].value).toBe(18.5);
    mockLocale = 'en-US';
  });

  it('does not save on dismissal or submit twice while saving', () => {
    mockCreateMetric.mockReturnValue(new Promise(() => {}));
    const { onClose } = renderSheet();
    fireEvent.click(screen.getByText('common.save'));
    fireEvent.click(screen.getByText('common.save'));
    expect(mockCreateMetric).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('dismiss'));
    expect(onClose).toHaveBeenCalledWith(false);
  });
});
