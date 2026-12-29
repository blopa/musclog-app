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
jest.mock('platework/src/components/TextInput', () => ({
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
    render(
      <AINutritionTrackingContextModal
        visible
        onClose={jest.fn()}
        value={{ description: '', tags: [] }}
        onChange={jest.fn()}
      />
    );

    expect(screen.getByText('meal-context-fields', { exact: false })).toBeTruthy();
    expect(screen.queryByText('common.energyUnit.kj')).toBeNull();
  });
});

describe('a context sheet with an unmet requirement', () => {
  it('says what is missing and does not apply', () => {
    const onApply = jest.fn();
    const onClose = jest.fn();
    render(
      <AINutritionTrackingContextModal
        visible
        onClose={onClose}
        onApply={onApply}
        requirement="more text needed"
        value={{ description: '', tags: [] }}
        onChange={jest.fn()}
      />
    );

    fireEvent.click(screen.getByText('food.aiNutritionContext.applyContext'));

    expect(screen.getByText('more text needed')).toBeTruthy();
    expect(onApply).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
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

  it('offers automatic, kcal and kJ as segments without changing the unit yet', () => {
    render(
      <AILabelContextModal
        visible
        onClose={jest.fn()}
        onApply={jest.fn()}
        labelEnergy={labelEnergy}
      />
    );

    expect(screen.getByText('food.aiLabelContext.energyAuto')).toBeTruthy();
    expect(screen.getByText('common.energyUnit.kcal')).toBeTruthy();
    expect(screen.getByText('common.energyUnit.kj')).toBeTruthy();

    fireEvent.click(screen.getByText('common.energyUnit.kj'));

    expect(labelEnergy.onChange).not.toHaveBeenCalled();
  });

  it('saves the chosen unit and the note on apply', () => {
    const onApply = jest.fn();
    const onClose = jest.fn();
    render(
      <AILabelContextModal visible onClose={onClose} onApply={onApply} labelEnergy={labelEnergy} />
    );

    fireEvent.click(screen.getByText('common.energyUnit.kj'));
    fireEvent.click(screen.getByText('food.aiNutritionContext.applyContext'));

    expect(labelEnergy.onChange).toHaveBeenCalledWith('kj');
    expect(onApply).toHaveBeenCalledWith('');
    expect(onClose).toHaveBeenCalled();
  });

  it('clears a remembered kJ unit when automatic is chosen and applied', () => {
    const onChange = jest.fn();
    render(
      <AILabelContextModal
        visible
        onClose={jest.fn()}
        onApply={jest.fn()}
        labelEnergy={{ unit: 'kj', onChange }}
      />
    );

    fireEvent.click(screen.getByText('food.aiLabelContext.energyAuto'));
    fireEvent.click(screen.getByText('food.aiNutritionContext.applyContext'));

    expect(onChange).toHaveBeenCalledWith('');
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
