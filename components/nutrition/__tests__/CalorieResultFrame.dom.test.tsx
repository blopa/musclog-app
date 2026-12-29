import { render, screen } from '@testing-library/react';
import { isPlated } from 'platework/src/theme/skin';
import { Text } from 'react-native';

import { CalorieResultFrame } from '@/components/nutrition/CalorieResultFrame';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@react-native-vector-icons/material-icons/static', () => 'span');

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];
const retroLight = THEMES['kinetic-retro-light'];
const kineticLight = THEMES['kinetic-light'];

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

  it('passes primary tone ink to render-prop children on kinetic-retro-light', () => {
    if (!isPlated(retroLight.skin)) {
      throw new Error('Expected kinetic-retro-light to have a plated skin');
    }
    mockedTheme.mockReturnValue(retroLight);
    let receivedInk: string | undefined;

    render(
      <CalorieResultFrame>
        {(ink) => {
          receivedInk = ink;
          return <Text style={{ color: ink }}>2500</Text>;
        }}
      </CalorieResultFrame>
    );

    expect(receivedInk).toBe(retroLight.skin.tones.primary.ink);
    expect(receivedInk).toBe('#000000');
    expect(receivedInk).not.toBe(retroLight.colors.text.onAccent);
    expect(screen.getByText('2500').style.color).toBe('rgb(0, 0, 0)');
  });

  it('passes text.onAccent ink to render-prop children on kinetic-light', () => {
    mockedTheme.mockReturnValue(kineticLight);
    let receivedInk: string | undefined;

    render(
      <CalorieResultFrame>
        {(ink) => {
          receivedInk = ink;
          return <Text style={{ color: ink }}>2500</Text>;
        }}
      </CalorieResultFrame>
    );

    expect(receivedInk).toBe(kineticLight.colors.text.onAccent);
    expect(receivedInk).toBe('#ffffff');
    expect(screen.getByText('2500').style.color).toBe('rgb(255, 255, 255)');
  });
});
