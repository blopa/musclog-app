import { act, fireEvent, render, screen } from '@testing-library/react';

import { EditFitnessDetailsModal } from '@/components/modals/EditFitnessDetailsModal';

const onSave = jest.fn();
const onClose = jest.fn();

const initialData = {
  units: 'metric' as const,
  weight: '70',
  height: '69',
  gender: 'male' as const,
  weightGoal: 'maintain' as const,
  fitnessGoal: 'general' as const,
  activityLevel: 2 as const,
  experience: 'beginner' as const,
  dob: '',
};

jest.mock('@/components/modals/DiscardChangesModal', () => ({ DiscardChangesModal: () => null }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatDecimal: (value: number) => String(value),
    formatInteger: (value: number) => String(value),
  }),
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
jest.mock('platework/src/components/FormFooter', () => ({
  FormFooter: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/HeightPickerInput', () => ({ HeightPickerInput: () => null }));
jest.mock('@/components/modals/HeightPickerModal', () => ({ HeightPickerModal: () => null }));
jest.mock('@/components/BirthdayNotes', () => ({ BirthdayNotes: () => null }));
jest.mock('platework/src/components/SegmentedControl', () => ({ SegmentedControl: () => null }));
jest.mock('platework/src/components/StepperInlineInput', () => ({
  StepperInlineInput: ({
    label,
    value,
    onIncrement,
    onDecrement,
    onChangeValue,
  }: {
    label: string;
    value: number;
    onIncrement: () => void;
    onDecrement: () => void;
    onChangeValue?: (value: number) => void;
  }) => (
    <div>
      <span>{label}</span>
      <span data-testid={`stepper-value-${label}`}>{value}</span>
      <button onClick={onIncrement}>{`+ ${label}`}</button>
      <button onClick={onDecrement}>{`- ${label}`}</button>
      <input
        aria-label={label}
        value={String(value)}
        onChange={(event) => onChangeValue?.(Number(event.target.value))}
      />
    </div>
  ),
}));
jest.mock('@/components/EditFitnessGoalsBody', () => ({ EditFitnessGoalsBody: () => null }));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
    error,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    error?: string | null;
  }) => (
    <>
      <input
        aria-label={label}
        value={value}
        onChange={(event) => onChangeText(event.target.value)}
      />
      {error ? <span>{error}</span> : null}
    </>
  ),
}));

const SAVE = 'editFitnessDetails.saveChanges';
const RANGE = 'common.bodyRange';

async function press(label: string) {
  await act(async () => {
    fireEvent.click(screen.getByText(label));
  });
}

describe('EditFitnessDetailsModal body limits', () => {
  beforeEach(() => jest.clearAllMocks());

  it('does not save an out-of-range height and shows the range', async () => {
    await act(async () => {
      render(
        <EditFitnessDetailsModal
          visible
          onClose={onClose}
          onSave={onSave}
          initialData={initialData}
        />
      );
    });

    await press(SAVE);

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText(RANGE)).toBeTruthy();
  });

  it('saves once the height is in range', async () => {
    await act(async () => {
      render(
        <EditFitnessDetailsModal
          visible
          onClose={onClose}
          onSave={onSave}
          initialData={initialData}
        />
      );
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText('editFitnessDetails.height'), {
        target: { value: '175' },
      });
    });
    await press(SAVE);

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ height: '175', weight: '70' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows no alert before the first save attempt', async () => {
    await act(async () => {
      render(
        <EditFitnessDetailsModal
          visible
          onClose={onClose}
          onSave={onSave}
          initialData={initialData}
        />
      );
    });

    expect(screen.queryAllByRole('alert')).toHaveLength(0);
  });

  it('shows one alert line for an out-of-range height after Save', async () => {
    await act(async () => {
      render(
        <EditFitnessDetailsModal
          visible
          onClose={onClose}
          onSave={onSave}
          initialData={initialData}
        />
      );
    });

    await press(SAVE);

    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].textContent).toBe(`editFitnessDetails.height: ${RANGE}`);
  });

  it('shows an alert line for an out-of-range weight after Save', async () => {
    await act(async () => {
      render(
        <EditFitnessDetailsModal
          visible
          onClose={onClose}
          onSave={onSave}
          initialData={{ ...initialData, weight: '5', height: '170' }}
        />
      );
    });

    await press(SAVE);

    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].textContent).toBe(`editFitnessDetails.currentWeight: ${RANGE}`);
  });

  it('removes the alert once the wrong height is corrected', async () => {
    await act(async () => {
      render(
        <EditFitnessDetailsModal
          visible
          onClose={onClose}
          onSave={onSave}
          initialData={initialData}
        />
      );
    });

    await press(SAVE);
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    await act(async () => {
      fireEvent.change(screen.getByLabelText('editFitnessDetails.height'), {
        target: { value: '175' },
      });
    });

    expect(screen.queryAllByRole('alert')).toHaveLength(0);
  });

  it('allows saving when weight and height are cleared to empty strings', async () => {
    await act(async () => {
      render(
        <EditFitnessDetailsModal
          visible
          onClose={onClose}
          onSave={onSave}
          initialData={initialData}
        />
      );
    });

    await act(async () => {
      fireEvent.change(screen.getByLabelText('editFitnessDetails.currentWeight'), {
        target: { value: '' },
      });
      fireEvent.change(screen.getByLabelText('editFitnessDetails.height'), {
        target: { value: '' },
      });
    });
    await press(SAVE);

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ weight: '', height: '' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('allows body fat up to 60% and clamps to 5-60%', async () => {
    await act(async () => {
      render(
        <EditFitnessDetailsModal
          visible
          onClose={onClose}
          onSave={onSave}
          initialData={{ ...initialData, height: '175', fatPercentage: 59.5 }}
        />
      );
    });

    const bfValue = () => screen.getByTestId('stepper-value-editFitnessDetails.fatPercentage');
    const bfInput = screen.getByLabelText('editFitnessDetails.fatPercentage');

    await act(async () => {
      fireEvent.click(screen.getByText('+ editFitnessDetails.fatPercentage'));
    });
    expect(bfValue().textContent).toBe('60');

    await act(async () => {
      fireEvent.click(screen.getByText('+ editFitnessDetails.fatPercentage'));
    });
    expect(bfValue().textContent).toBe('60');

    await act(async () => {
      fireEvent.change(bfInput, { target: { value: '75' } });
    });
    expect(bfValue().textContent).toBe('60');

    await act(async () => {
      fireEvent.change(bfInput, { target: { value: '2' } });
    });
    expect(bfValue().textContent).toBe('5');

    await act(async () => {
      fireEvent.click(screen.getByText('- editFitnessDetails.fatPercentage'));
    });
    expect(bfValue().textContent).toBe('5');

    await press(SAVE);
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ fatPercentage: 5 }));
  });
});
