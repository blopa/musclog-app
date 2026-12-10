import { fireEvent, render, screen } from '@testing-library/react';

import { LabelEnergyUnitButton } from '@/components/camera/LabelEnergyUnitButton';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));

describe('LabelEnergyUnitButton', () => {
  it('shows the automatic label when no unit is chosen', () => {
    render(<LabelEnergyUnitButton unit="" onChange={jest.fn()} />);

    expect(screen.getByText('food.aiLabelContext.energyAuto')).toBeTruthy();
  });

  it('shows kcal when kilocalories are chosen', () => {
    render(<LabelEnergyUnitButton unit="kcal" onChange={jest.fn()} />);

    expect(screen.getByText('common.energyUnit.kcal')).toBeTruthy();
  });

  it('shows kJ when kilojoules are chosen', () => {
    render(<LabelEnergyUnitButton unit="kj" onChange={jest.fn()} />);

    expect(screen.getByText('common.energyUnit.kj')).toBeTruthy();
  });

  it('switches to kJ from kcal', () => {
    const onChange = jest.fn();
    render(<LabelEnergyUnitButton unit="kcal" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button'));

    expect(onChange).toHaveBeenCalledWith('kj');
  });

  it('switches from kJ back to automatic', () => {
    const onChange = jest.fn();
    render(<LabelEnergyUnitButton unit="kj" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button'));

    expect(onChange).toHaveBeenCalledWith('');
  });

  it('cycles automatic, kcal, kJ and back to automatic', () => {
    const onChange = jest.fn();
    const { rerender } = render(<LabelEnergyUnitButton unit="" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button'));
    expect(onChange).toHaveBeenLastCalledWith('kcal');

    rerender(<LabelEnergyUnitButton unit="kcal" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onChange).toHaveBeenLastCalledWith('kj');

    rerender(<LabelEnergyUnitButton unit="kj" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(onChange).toHaveBeenCalledTimes(3);
  });
});
