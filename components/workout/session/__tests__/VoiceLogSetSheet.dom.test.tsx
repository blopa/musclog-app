import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import {
  VoiceLogSetSheet,
  type VoiceLogSetSheetProps,
} from '@/components/workout/session/VoiceLogSetSheet';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    title,
    subtitle,
    footer,
    children,
    onClose,
  }: {
    title: string;
    subtitle?: string;
    footer: React.ReactNode;
    children: React.ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <h2>{title}</h2>
      {subtitle ? <p>{subtitle}</p> : null}
      <button onClick={onClose}>dismiss</button>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('platework/src/components/ChipScroller', () => ({
  ChipScroller: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    loading,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    loading?: boolean;
  }) => (
    <button disabled={disabled || loading} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/NumericTextField', () => ({
  NumericTextField: ({
    value,
    onChangeText,
    accessibilityLabel,
    invalid,
    editable,
  }: {
    value: string;
    onChangeText: (text: string) => void;
    accessibilityLabel: string;
    invalid?: boolean;
    editable?: boolean;
  }) => (
    <input
      aria-label={accessibilityLabel}
      aria-invalid={invalid ? 'true' : 'false'}
      value={value}
      readOnly={editable === false}
      onChange={(event) => onChangeText(event.target.value)}
    />
  ),
}));
jest.mock('platework/src/components/Chip', () => ({
  Chip: ({
    label,
    selected,
    disabled,
    onPress,
  }: {
    label: string;
    selected?: boolean;
    disabled?: boolean;
    onPress: () => void;
  }) => (
    <button aria-pressed={selected ? 'true' : 'false'} disabled={disabled} onClick={onPress}>
      {`rir-chip-${label}`}
    </button>
  ),
}));

function renderSheet(overrides: Partial<VoiceLogSetSheetProps> = {}) {
  const onSave = overrides.onSave ?? jest.fn(() => Promise.resolve(true));
  const onClose = overrides.onClose ?? jest.fn();

  render(
    <VoiceLogSetSheet
      visible
      exerciseName="Bench Press"
      setLabel="Set 2"
      units="metric"
      manual={false}
      initialDraft={{ weight: '100', reps: '8', rir: '2', rpe: '8', partials: '0' }}
      locale="en-US"
      busy={false}
      onSave={onSave}
      onClose={onClose}
      {...overrides}
    />
  );

  return { onSave, onClose };
}

const weightField = () => screen.getByLabelText('workoutSession.weight') as HTMLInputElement;
const repsField = () => screen.getByLabelText('workoutSession.reps') as HTMLInputElement;
const rirField = () => screen.getByLabelText('trainingFlow.rirLabel') as HTMLInputElement;
const saveButton = () =>
  screen.getByRole('button', { name: 'voiceInput.workout.logSet.save' }) as HTMLButtonElement;

describe('VoiceLogSetSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders nothing when visible is false', () => {
    renderSheet({ visible: false });

    expect(screen.queryByText('voiceInput.workout.logSet.title')).toBeNull();
  });

  it('renders prefilled weight, reps and RIR with metric kg unit label', () => {
    renderSheet({ units: 'metric' });

    expect(screen.getByText('voiceInput.workout.logSet.title')).toBeTruthy();
    expect(
      screen.getByText(
        'voiceInput.workout.logSet.setSubtitle:{"exercise":"Bench Press","set":"Set 2"}'
      )
    ).toBeTruthy();
    expect(screen.getByText('workoutSession.kg')).toBeTruthy();
    expect(screen.queryByText('workoutSession.lb')).toBeNull();
    expect(weightField().value).toBe('100');
    expect(repsField().value).toBe('8');
    expect(rirField().value).toBe('2');
    expect(saveButton().disabled).toBe(false);
  });

  it('renders prefilled fields with imperial lb unit label', () => {
    renderSheet({
      units: 'imperial',
      initialDraft: { weight: '225', reps: '5', rir: '' },
    });

    expect(screen.getByText('workoutSession.lb')).toBeTruthy();
    expect(screen.queryByText('workoutSession.kg')).toBeNull();
    expect(weightField().value).toBe('225');
    expect(repsField().value).toBe('5');
    expect(rirField().value).toBe('');
  });

  it('validates weight, reps > 0 and RIR 0-9, disabling Save and showing an alert', () => {
    renderSheet();

    fireEvent.change(weightField(), { target: { value: 'abc' } });
    expect(saveButton().disabled).toBe(true);
    expect(weightField().getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe('trainingFlow.invalidWeight');

    fireEvent.change(weightField(), { target: { value: '0' } });
    expect(saveButton().disabled).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.change(repsField(), { target: { value: '0' } });
    expect(saveButton().disabled).toBe(true);
    expect(repsField().getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe('trainingFlow.invalidReps');

    fireEvent.change(repsField(), { target: { value: '10' } });
    expect(saveButton().disabled).toBe(false);

    fireEvent.change(rirField(), { target: { value: '10' } });
    expect(saveButton().disabled).toBe(true);
    expect(rirField().getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe('trainingFlow.invalidRir');

    fireEvent.change(rirField(), { target: { value: '0' } });
    expect(saveButton().disabled).toBe(false);

    fireEvent.change(rirField(), { target: { value: '9' } });
    expect(saveButton().disabled).toBe(false);
  });

  it('updates RIR when tapping a RirQuickPick chip and links RPE', async () => {
    const onSave = jest.fn(() => Promise.resolve(true));
    renderSheet({ initialDraft: { weight: '100', reps: '8', rir: '' }, onSave });

    fireEvent.click(screen.getByRole('button', { name: 'rir-chip-1' }));
    expect(rirField().value).toBe('1');

    fireEvent.click(saveButton());
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0].repsInReserve).toBe(1);
    expect(onSave.mock.calls[0][0].difficultyLevel).toBe(9);
  });

  it('clears RIR when tapping the already selected RirQuickPick chip', () => {
    renderSheet({ initialDraft: { weight: '100', reps: '8', rir: '1', rpe: '9' } });

    fireEvent.click(screen.getByRole('button', { name: 'rir-chip-1' }));
    expect(rirField().value).toBe('');
  });

  it('converts imperial weight to kg via valuesFromDraft and closes on true', async () => {
    const onSave = jest.fn(() => Promise.resolve(true));
    const onClose = jest.fn();
    renderSheet({
      units: 'imperial',
      initialDraft: { weight: '225', reps: '5', rir: '1' },
      manual: true,
      onSave,
      onClose,
    });

    fireEvent.click(saveButton());

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledTimes(1);
    const savedValues = onSave.mock.calls[0][0];
    expect(savedValues.weight).toBeCloseTo(102.06, 2);
    expect(savedValues.reps).toBe(5);
    expect(savedValues.repsInReserve).toBe(1);
    expect(savedValues.difficultyLevel).toBeUndefined();
    expect(savedValues.partials).toBe(0);
    expect(savedValues.manual).toBe(true);
  });

  it('does not mark the set as typed over when only the effort changes', async () => {
    const onSave = jest.fn(() => Promise.resolve(true));
    renderSheet({ initialDraft: { weight: '100', reps: '8', rir: '' }, onSave });

    fireEvent.change(rirField(), { target: { value: '2' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0].manual).toBe(false);
  });

  it('keeps the sheet open when onSave resolves to false', async () => {
    const onSave = jest.fn(() => Promise.resolve(false));
    const onClose = jest.fn();
    renderSheet({ onSave, onClose });

    fireEvent.click(saveButton());

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('guards against double-tap while saving is in flight', async () => {
    let resolveSave: (value: boolean) => void = () => undefined;
    const onSave = jest.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveSave = resolve;
        })
    );
    const onClose = jest.fn();
    renderSheet({ onSave, onClose });

    await act(async () => {
      fireEvent.click(saveButton());
      fireEvent.click(saveButton());
    });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(saveButton().disabled).toBe(true);

    await act(async () => {
      resolveSave(true);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disables Save and inputs when busy is true', () => {
    renderSheet({ busy: true });

    expect(saveButton().disabled).toBe(true);
    expect(weightField().readOnly).toBe(true);
    expect(repsField().readOnly).toBe(true);
    expect(rirField().readOnly).toBe(true);
  });

  it('closes without calling onSave when dismissed without tapping Save', () => {
    const { onSave, onClose } = renderSheet();

    fireEvent.click(screen.getByText('dismiss'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });
});
