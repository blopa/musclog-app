import { render, screen } from '@testing-library/react';
import { Text } from 'react-native';

import { CalorieResultFrame } from '@/components/nutrition/CalorieResultFrame';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@react-native-vector-icons/material-icons/static', () => 'span');

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

describe('CalorieResultFrame', () => {
  it('stays a plain filled box on a flat theme', () => {
    mockedTheme.mockReturnValue(depth);
    render(
      <CalorieResultFrame>
        <Text>2500</Text>
      </CalorieResultFrame>
    );

    expect(screen.getByText('2500')).toBeTruthy();
    expect(screen.getByTestId('calorie-result-card').style.paddingBottom).not.toBe(
      `${retro.skin.plateOffset.lg}px`
    );
  });

  it('draws the large retro plate around the figures', () => {
    mockedTheme.mockReturnValue(retro);
    render(
      <CalorieResultFrame>
        <Text>2500</Text>
      </CalorieResultFrame>
    );
    const card = screen.getByTestId('calorie-result-card');

    expect(screen.getByText('2500')).toBeTruthy();
    expect(card.style.paddingBottom).toBe(`${retro.skin.plateOffset.lg}px`);
    expect(card.style.paddingRight).toBe(`${retro.skin.plateOffset.lg}px`);
  });
});
