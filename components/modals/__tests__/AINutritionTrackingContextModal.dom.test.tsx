import { fireEvent, render, screen } from '@testing-library/react';

import { AINutritionTrackingContextModal } from '@/components/modals/AINutritionTrackingContextModal';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('@/components/camera/MealContextFields', () => ({ MealContextFields: () => null }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));

const baseProps = { visible: true, onClose: jest.fn() };

describe('AINutritionTrackingContextModal energy unit choice', () => {
  it('shows no energy unit choice without the new props', () => {
    render(<AINutritionTrackingContextModal {...baseProps} />);

    expect(screen.queryByText('food.aiNutritionContext.labelEnergyUnit')).toBeNull();
    expect(screen.queryByText('common.energyUnit.kj')).toBeNull();
  });

  it('calls onLabelEnergyUnitChange with kj when the kJ segment is pressed', () => {
    const onLabelEnergyUnitChange = jest.fn();
    render(
      <AINutritionTrackingContextModal
        {...baseProps}
        labelEnergyUnit="kcal"
        onLabelEnergyUnitChange={onLabelEnergyUnitChange}
      />
    );

    expect(screen.getByText('food.aiNutritionContext.labelEnergyUnit')).toBeTruthy();
    fireEvent.click(screen.getByText('common.energyUnit.kj'));

    expect(onLabelEnergyUnitChange).toHaveBeenCalledWith('kj');
  });
});
