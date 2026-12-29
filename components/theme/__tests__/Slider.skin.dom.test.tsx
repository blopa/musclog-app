import { fireEvent, render } from '@testing-library/react';
import { Slider } from 'platework/src/components/Slider';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@react-native-community/slider', () => ({
  __esModule: true,
  default: ({ value, onValueChange }: { value: number; onValueChange: (next: number) => void }) =>
    require('react').createElement('input', {
      value,
      onChange: (event: { target: { value: string } }) => onValueChange(Number(event.target.value)),
    }),
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));

const mockedTheme = jest.mocked(useTheme);

describe('Slider', () => {
  it('keeps the value and draws no outline on the flat skin', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { container } = render(
      <Slider value={3} min={0} max={10} onChange={jest.fn()} variant="solid" />
    );

    const input = container.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('3');
    expect(container.innerHTML).not.toContain(`${THEMES['kinetic-depth'].skin.outlineColor}`);
  });

  it('draws a square knob and an outlined track on the memphis skin', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const retro = THEMES['kinetic-retro'];
    const { container } = render(
      <Slider value={3} min={0} max={10} onChange={jest.fn()} variant="solid" />
    );

    const input = container.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('3');
    expect(container.innerHTML).toContain(`${retro.skin.outline.regular}px`);
  });

  it('renders the drawn knob and track on the memphis skin', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const { getByTestId } = render(
      <Slider value={3} min={0} max={10} onChange={jest.fn()} variant="solid" />
    );

    expect(getByTestId('slider-knob')).toBeTruthy();
    expect(getByTestId('slider-track')).toBeTruthy();
  });

  it('still calls onChange with the new value on the memphis skin', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const onChange = jest.fn();
    const { container } = render(
      <Slider value={3} min={0} max={10} onChange={onChange} variant="solid" />
    );

    const input = container.querySelector('input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '7' } });

    expect(onChange).toHaveBeenCalledWith(7);
  });

  it('draws neither the knob nor the track test ids on the flat skin', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { queryByTestId } = render(
      <Slider value={3} min={0} max={10} onChange={jest.fn()} variant="solid" />
    );

    expect(queryByTestId('slider-knob')).toBeNull();
    expect(queryByTestId('slider-track')).toBeNull();
  });
});
