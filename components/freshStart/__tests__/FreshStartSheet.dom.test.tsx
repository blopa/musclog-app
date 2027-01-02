/**
 * @jest-environment jsdom
 */

import { Platform } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react';

import { FreshStartSheet } from '@/components/freshStart/FreshStartSheet';
import type { UseFreshStartResult } from '@/hooks/useFreshStart';

function setPlatform(os: string) {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
}

const originalOs = Platform.OS;
const mockShowSnackbar = jest.fn();
const mockEnsure = jest.fn<Promise<boolean>, []>();

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}|${JSON.stringify(options)}` : key,
    i18n: { language: 'en' },
  }),
}));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/services/FreshStartNotificationService', () => ({
  FreshStartNotificationService: { ensureReminderPermission: () => mockEnsure() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/workout', () => ({
  getWeekdayLabels: () => ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  getWeekdayNames: () => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
}));
jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: ({ pose }: { pose: string }) => <div data-testid={`loggy-${pose}`} />,
  useLoggyVisible: () => true,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    onClose,
    footer,
    children,
  }: {
    visible: boolean;
    onClose: () => void;
    footer: React.ReactNode;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <button type="button" data-testid="modal-close" onClick={onClose} />
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button type="button" data-testid="discard-confirm" onClick={onConfirm} /> : null,
}));
jest.mock('@/components/modals/TimePickerModal', () => ({ TimePickerModal: () => null }));
jest.mock('platework/src/components/PickerButton', () => ({
  PickerButton: ({ label, testID }: { label: string; testID?: string }) => (
    <div data-testid={testID}>{label}</div>
  ),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    testID,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button type="button" data-testid={testID} disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/Switch', () => ({
  Switch: ({
    value,
    onValueChange,
    testID,
  }: {
    value: boolean;
    onValueChange: (value: boolean) => void;
    testID?: string;
  }) => (
    <input
      type="checkbox"
      data-testid={testID}
      checked={value}
      onChange={(event) => onValueChange(event.target.checked)}
    />
  ),
}));
jest.mock('platework/src/components/StepperInput', () => ({
  StepperInput: ({
    label,
    value,
    onIncrement,
  }: {
    label: string;
    value: number;
    onIncrement: () => void;
  }) => (
    <button
      type="button"
      data-testid={`stepper-${label}`}
      data-value={value}
      onClick={onIncrement}
    />
  ),
}));
jest.mock('platework/src/components/WeekdayPicker', () => ({
  WeekdayPicker: ({
    selectedDays,
    onToggleDay,
  }: {
    selectedDays: number[];
    onToggleDay: (day: number) => void;
  }) => (
    <div data-testid="weekdays" data-selected={selectedDays.join(',')}>
      <button type="button" data-testid="day-1" onClick={() => onToggleDay(1)} />
    </div>
  ),
}));

const base: UseFreshStartResult = {
  view: { kind: 'offer', tracks: ['training', 'food'] },
  progress: null,
  habits: {
    training: { established: true, weeklyCounts: [], suggestion: 3, suggestionFromHistory: true },
    food: { established: true, weeklyCounts: [], suggestion: 5, suggestionFromHistory: true },
  },
  state: { seasonYear: 2027, status: 'none', training: null, food: null, joinedAt: null },
  window: null,
  usualWeekdays: [0, 2],
  currentWeeklyGoal: null,
  workoutDayIsos: [],
  foodDayIsos: [],
  isLoading: false,
  join: jest.fn(async () => undefined),
  dismiss: jest.fn(),
  refresh: jest.fn(),
};

const trainingKey = 'stepper-freshStart.sheet.trainingPerWeek';
const foodKey = 'stepper-freshStart.sheet.foodPerWeek';

function renderSheet(freshStart: UseFreshStartResult, mode: 'start' | 'edit' = 'start') {
  const onClose = jest.fn();
  const utils = render(
    <FreshStartSheet visible onClose={onClose} freshStart={freshStart} mode={mode} />
  );

  return { ...utils, onClose };
}

describe('FreshStartSheet', () => {
  afterAll(() => setPlatform(originalOs));

  beforeEach(() => {
    jest.clearAllMocks();
    setPlatform('ios');
    mockEnsure.mockResolvedValue(true);
  });

  it('prefills from habits and shows the only Loggy of the feature', () => {
    const { getByTestId, queryByTestId } = renderSheet(base);

    expect(getByTestId(trainingKey).getAttribute('data-value')).toBe('3');
    expect(getByTestId(foodKey).getAttribute('data-value')).toBe('5');
    expect(getByTestId('weekdays').getAttribute('data-selected')).toBe('0,2');
    expect(getByTestId('loggy-writing')).toBeTruthy();
    expect(queryByTestId('fresh-start-time')).toBeNull();
  });

  it('shows the history helper only when it comes from history, and the replaced goal', () => {
    const { getByTestId, queryByTestId, rerender } = renderSheet({ ...base, currentWeeklyGoal: 4 });

    expect(getByTestId('fresh-start-from-history').textContent).toContain('"count":3');
    expect(getByTestId('fresh-start-replaces').textContent).toContain('"count":4');
    rerender(
      <FreshStartSheet
        visible
        onClose={jest.fn()}
        mode="start"
        freshStart={{
          ...base,
          habits: {
            ...base.habits!,
            training: { ...base.habits!.training, suggestionFromHistory: false },
          },
        }}
      />
    );
    expect(queryByTestId('fresh-start-from-history')).toBeNull();
    expect(queryByTestId('fresh-start-replaces')).toBeNull();
  });

  it('cannot switch off the last track', () => {
    const { getByTestId } = renderSheet(base);

    fireEvent.click(getByTestId('fresh-start-include-food'));
    expect(getByTestId('fresh-start-include-food')).toHaveProperty('checked', false);
    fireEvent.click(getByTestId('fresh-start-include-training'));
    expect(getByTestId('fresh-start-include-training')).toHaveProperty('checked', true);
  });

  it('has no switches with one track', () => {
    const { queryByTestId } = renderSheet({
      ...base,
      view: { ...base.view, tracks: ['food'] },
    });

    expect(queryByTestId('fresh-start-include-food')).toBeNull();
    expect(queryByTestId('fresh-start-training')).toBeNull();
  });

  it('joins with the chosen commitment and closes', async () => {
    const join = jest.fn(async () => undefined);
    const { getByTestId, onClose } = renderSheet({ ...base, join });

    fireEvent.click(getByTestId(trainingKey));
    await act(async () => {
      fireEvent.click(getByTestId('fresh-start-submit'));
    });

    expect(join).toHaveBeenCalledWith({
      training: { perWeek: 4, weekdays: [0, 2], time: '18:00', remind: false },
      food: { daysPerWeek: 5 },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('stays open and reports when saving fails', async () => {
    const join = jest.fn(async () => {
      throw new Error('nope');
    });
    const { getByTestId, onClose } = renderSheet({ ...base, join });

    await act(async () => {
      fireEvent.click(getByTestId('fresh-start-submit'));
    });

    expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'freshStart.sheet.saveFailed');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('hides the reminder on web', () => {
    setPlatform('web');
    const { queryByTestId } = renderSheet(base);

    expect(queryByTestId('fresh-start-remind')).toBeNull();
  });

  it('keeps the reminder off when permission is denied', async () => {
    mockEnsure.mockResolvedValue(false);
    const { getByTestId } = renderSheet(base);

    await act(async () => {
      fireEvent.click(getByTestId('fresh-start-remind'));
    });

    expect(getByTestId('fresh-start-remind')).toHaveProperty('checked', false);
    expect(getByTestId('fresh-start-denied')).toBeTruthy();
  });

  it('needs a weekday before the reminder turns on', async () => {
    const { getByTestId } = renderSheet({ ...base, usualWeekdays: [] });

    await act(async () => {
      fireEvent.click(getByTestId('fresh-start-remind'));
    });

    expect(mockEnsure).not.toHaveBeenCalled();
    expect(getByTestId('fresh-start-needs-days')).toBeTruthy();
    expect(getByTestId('fresh-start-remind')).toHaveProperty('checked', false);
  });

  it('turns the reminder on once permission is granted', async () => {
    const { getByTestId } = renderSheet(base);

    await act(async () => {
      fireEvent.click(getByTestId('fresh-start-remind'));
    });

    await waitFor(() => expect(getByTestId('fresh-start-remind')).toHaveProperty('checked', true));
    expect(getByTestId('fresh-start-time')).toBeTruthy();
  });

  it('asks before closing with changes and closes at once without', async () => {
    const { getByTestId, queryByTestId, onClose } = renderSheet(base);

    fireEvent.click(getByTestId('modal-close'));
    expect(onClose).toHaveBeenCalledTimes(1);

    const second = renderSheet(base);
    fireEvent.click(second.getAllByTestId(trainingKey)[0]);
    fireEvent.click(second.getAllByTestId('modal-close')[0]);
    expect(second.onClose).not.toHaveBeenCalled();
    expect(queryByTestId('discard-confirm')).toBeTruthy();
  });

  it('edits the committed plan and says Save', () => {
    const { getByTestId } = renderSheet(
      {
        ...base,
        view: { kind: 'joined', tracks: ['training', 'food'] },
        state: {
          seasonYear: 2027,
          status: 'joined',
          training: { perWeek: 2, weekdays: [4], time: '07:30', remind: false },
          food: null,
          joinedAt: 1,
        },
        currentWeeklyGoal: 2,
      },
      'edit'
    );

    expect(getByTestId(trainingKey).getAttribute('data-value')).toBe('2');
    expect(getByTestId('weekdays').getAttribute('data-selected')).toBe('4');
    expect(getByTestId('fresh-start-submit').textContent).toBe('freshStart.sheet.save');
  });
});
