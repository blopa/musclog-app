import {
  formatAddExerciseWeight,
  parseAddExerciseRestTime,
} from '@/components/modals/AddExerciseModal';
import { parseLocalizedDecimalString } from '@/utils/localizedDecimalInput';

jest.mock('@/components/modals/exercisePicker/ExercisePickerSelection', () => ({
  ExercisePickerSelection: () => null,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));
jest.mock('@/components/cards/SelectedExerciseCard', () => ({ SelectedExerciseCard: () => null }));
jest.mock('@/components/skin/SkinBox', () => ({ SkinBox: () => null, SkinPressable: () => null }));
jest.mock('@/components/theme/Button', () => ({ Button: () => null }));
jest.mock('@/components/theme/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
jest.mock('@/components/theme/StepperInlineInput', () => ({ StepperInlineInput: () => null }));
jest.mock('@/components/theme/Switch', () => ({ Switch: () => null }));
jest.mock('@/components/theme/TextInput', () => ({ TextInput: () => null }));
jest.mock('@/components/workout/ProgressionRuleEditor', () => ({
  ProgressionRuleRow: () => null,
  ProgressionRuleSheet: () => null,
}));
jest.mock('@/components/modals/exercisePicker/ExercisePickerList', () => ({
  ExercisePickerList: () => null,
}));
jest.mock('@/components/modals/exercisePicker/ExercisePickerCreate', () => ({
  ExercisePickerCreate: () => null,
}));
jest.mock('@/components/modals/exercisePicker/useExercisePicker', () => ({
  useExercisePicker: () => ({}),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({ FullScreenModal: () => null }));

describe('AddExerciseModal helpers', () => {
  it('formats weight using the active decimal separator without 10x drift in comma locales', () => {
    const firstStep = formatAddExerciseWeight(62.5, ',');
    expect(firstStep).toBe('62,5');

    const parsed = parseLocalizedDecimalString(firstStep, ',', 1);
    expect(parsed).toBe(62.5);

    const secondStep = formatAddExerciseWeight(parsed + 2.5, ',');
    expect(secondStep).toBe('65');
  });

  it('clamps negative weights to 0', () => {
    expect(formatAddExerciseWeight(-2.5, '.')).toBe('0');
    expect(formatAddExerciseWeight(-2.5, ',')).toBe('0');
  });

  it('preserves 0s rest time instead of defaulting falsy 0 to 60', () => {
    expect(parseAddExerciseRestTime('0')).toBe(0);
    expect(parseAddExerciseRestTime('45')).toBe(45);
    expect(parseAddExerciseRestTime('')).toBe(60);
    expect(parseAddExerciseRestTime('invalid')).toBe(60);
    expect(parseAddExerciseRestTime('-10')).toBe(0);
  });
});
