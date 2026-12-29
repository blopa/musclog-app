import { fireEvent, render, screen } from '@testing-library/react';

import { EditCycleSetupData } from '@/components/EditCycleSetupData';
import { cycleConfigSchema } from '@/utils/cycle/preferences';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: { border: { default: '' }, text: { secondary: '' }, accent: { primary: '' } },
    skin: require('@/theme').darkTheme.skin,
  }),
}));
jest.mock('@/components/cycle/ContextFields', () => ({ ContextFields: () => null }));
jest.mock('@/components/cycle/CycleGoals', () => ({ CycleGoals: () => null }));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('platework/src/components/Chip', () => ({ Chip: () => null }));
jest.mock('platework/src/components/NumericInput', () => ({
  NumericInput: ({
    label,
    value,
    onChangeText,
    onBlur,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    onBlur?: () => void;
  }) => (
    <input
      aria-label={label}
      value={value}
      onChange={(e) => onChangeText(e.target.value)}
      onBlur={onBlur}
    />
  ),
}));

function lastForm(onFormChange: jest.Mock) {
  return onFormChange.mock.calls[onFormChange.mock.calls.length - 1][0];
}

function setup() {
  const onFormChange = jest.fn();
  render(<EditCycleSetupData onFormChange={onFormChange} />);

  return onFormChange;
}

const CYCLE = 'onboarding.cycleSetup.length.cycleLengthLabel';
const PERIOD = 'onboarding.cycleSetup.length.periodDurationLabel';

describe('EditCycleSetupData typed lengths', () => {
  it.each(['', '0', '2', '14', '121', '280', 'abc'])(
    'never reports a cycle length the config schema refuses after typing %p',
    (text) => {
      const onFormChange = setup();
      fireEvent.change(screen.getByLabelText(CYCLE), { target: { value: text } });
      const form = lastForm(onFormChange);

      expect(() =>
        cycleConfigSchema.parse({
          fallbackCycleLength: form.cycleLength,
          fallbackPeriodDuration: form.periodDuration,
        })
      ).not.toThrow();
    }
  );

  it.each(['', '0', '31', '99'])(
    'never reports a period duration the config schema refuses after typing %p',
    (text) => {
      const onFormChange = setup();
      fireEvent.change(screen.getByLabelText(PERIOD), { target: { value: text } });
      const form = lastForm(onFormChange);

      expect(() =>
        cycleConfigSchema.parse({
          fallbackCycleLength: form.cycleLength,
          fallbackPeriodDuration: form.periodDuration,
        })
      ).not.toThrow();
    }
  );

  it('lets the person clear the field and type a new value', () => {
    const onFormChange = setup();
    const field = screen.getByLabelText(CYCLE) as HTMLInputElement;
    fireEvent.change(field, { target: { value: '' } });

    expect(field.value).toBe('');

    fireEvent.change(field, { target: { value: '3' } });
    fireEvent.change(field, { target: { value: '31' } });

    expect(field.value).toBe('31');
    expect(lastForm(onFormChange).cycleLength).toBe(31);
  });

  it('shows the value that will be saved once the field loses focus', () => {
    const onFormChange = setup();
    const field = screen.getByLabelText(CYCLE) as HTMLInputElement;
    fireEvent.change(field, { target: { value: '2' } });
    fireEvent.blur(field);

    expect(field.value).toBe('15');
    expect(lastForm(onFormChange).cycleLength).toBe(15);
  });
});
