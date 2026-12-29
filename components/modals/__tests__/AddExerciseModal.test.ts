import { parseLocalizedDecimalString } from 'platework/src/utils/localizedDecimalInput';

import {
  formatAddExerciseWeight,
  parseAddExerciseRestTime,
} from '@/components/modals/AddExerciseModal';

jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));
jest.mock('@/components/cards/SelectedExerciseCard', () => ({ SelectedExerciseCard: () => null }));
jest.mock('platework/src/skin/SkinBox', () => ({ SkinBox: () => null, SkinPressable: () => null }));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('platework/src/components/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
jest.mock('platework/src/components/StepperInlineInput', () => ({
  StepperInlineInput: () => null,
}));
jest.mock('platework/src/components/Switch', () => ({ Switch: () => null }));
jest.mock('platework/src/components/TextInput', () => ({ TextInput: () => null }));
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
