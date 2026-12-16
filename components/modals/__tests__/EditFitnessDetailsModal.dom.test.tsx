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
jest.mock('@/components/theme/FormFooter', () => ({
  FormFooter: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/HeightPickerInput', () => ({ HeightPickerInput: () => null }));
jest.mock('@/components/modals/HeightPickerModal', () => ({ HeightPickerModal: () => null }));
jest.mock('@/components/BirthdayNotes', () => ({ BirthdayNotes: () => null }));
jest.mock('@/components/theme/SegmentedControl', () => ({ SegmentedControl: () => null }));
jest.mock('@/components/theme/StepperInlineInput', () => ({ StepperInlineInput: () => null }));
jest.mock('@/components/EditFitnessGoalsBody', () => ({ EditFitnessGoalsBody: () => null }));
jest.mock('@/components/theme/TextInput', () => ({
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
});
