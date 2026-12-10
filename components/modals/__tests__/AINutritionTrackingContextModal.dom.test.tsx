import { fireEvent, render, screen } from '@testing-library/react';

import { AILabelContextModal } from '@/components/modals/AILabelContextModal';
import { AINutritionTrackingContextModal } from '@/components/modals/AINutritionTrackingContextModal';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('@/components/camera/MealContextFields', () => ({
  MealContextFields: () => 'meal-context-fields',
}));
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
  }) => (
    <input
      aria-label={label}
      value={value}
      onChange={(event) => onChangeText(event.target.value)}
    />
  ),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));

const labelEnergy = { unit: 'kcal' as const, onChange: jest.fn() };

const typeNote = (text: string) =>
  fireEvent.change(screen.getByLabelText('food.aiLabelContext.note'), { target: { value: text } });

describe('the AI context sheet of the meal photo', () => {
  it('asks about the meal and offers no label energy unit', () => {
    render(<AINutritionTrackingContextModal visible onClose={jest.fn()} />);

    expect(screen.getByText('meal-context-fields', { exact: false })).toBeTruthy();
    expect(screen.queryByText('common.energyUnit.kj')).toBeNull();
  });
});

describe('the AI context sheet of the label scan', () => {
  beforeEach(() => jest.clearAllMocks());

  it('has no meal description or quick tags', () => {
    render(
      <AILabelContextModal
        visible
        onClose={jest.fn()}
        onApply={jest.fn()}
        labelEnergy={labelEnergy}
      />
    );

    expect(screen.queryByText('meal-context-fields', { exact: false })).toBeNull();
  });

  it('changes the label energy unit to kj when the kJ segment is pressed', () => {
    render(
      <AILabelContextModal
        visible
        onClose={jest.fn()}
        onApply={jest.fn()}
        labelEnergy={labelEnergy}
      />
    );

    fireEvent.click(screen.getByText('common.energyUnit.kj'));

    expect(labelEnergy.onChange).toHaveBeenCalledWith('kj');
  });

  it('hands over the trimmed note on apply', () => {
    const onApply = jest.fn();
    const onClose = jest.fn();
    render(
      <AILabelContextModal visible onClose={onClose} onApply={onApply} labelEnergy={labelEnergy} />
    );

    typeNote('  Strawberry yoghurt ');
    fireEvent.click(screen.getByText('food.aiNutritionContext.applyContext'));

    expect(onApply).toHaveBeenCalledWith('Strawberry yoghurt');
    expect(onClose).toHaveBeenCalled();
  });

  it('drops the note on cancel', () => {
    const onApply = jest.fn();
    render(
      <AILabelContextModal
        visible
        onClose={jest.fn()}
        onApply={onApply}
        labelEnergy={labelEnergy}
      />
    );

    typeNote('Strawberry yoghurt');
    fireEvent.click(screen.getByText('food.aiNutritionContext.cancel'));

    expect(onApply).not.toHaveBeenCalled();
  });
});
