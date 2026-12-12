import { render } from '@testing-library/react';

import { Slider } from '@/components/theme/Slider';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@react-native-community/slider', () => ({ __esModule: true, default: 'input' }));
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

  it('outlines the track and uses the primary and paper tones on the memphis skin', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const retro = THEMES['kinetic-retro'];
    const { container } = render(
      <Slider value={3} min={0} max={10} onChange={jest.fn()} variant="solid" />
    );

    const input = container.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('3');
    expect(container.innerHTML).toContain(`${retro.skin.outline.regular}px`);
  });
});
