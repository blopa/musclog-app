import { fireEvent, render, screen } from '@testing-library/react';

import { LabelEnergyUnitButton } from '@/components/camera/LabelEnergyUnitButton';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));

describe('LabelEnergyUnitButton', () => {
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

  it('switches to kcal from kJ', () => {
    const onChange = jest.fn();
    render(<LabelEnergyUnitButton unit="kj" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button'));

    expect(onChange).toHaveBeenCalledWith('kcal');
  });
});
