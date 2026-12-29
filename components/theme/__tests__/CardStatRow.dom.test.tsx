/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';
import { CardStatRow } from 'platework/src/components/CardStatRow';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));

const mockedTheme = jest.mocked(useTheme);

const normalizedColor = (color: string) => {
  const element = document.createElement('div');
  element.style.color = color;

  return element.style.color;
};

const stats = [
  { label: 'Protein', value: '30 g', labelColor: '#ff0000' },
  { label: 'Carbs', value: '40 g' },
];

describe('CardStatRow', () => {
  it.each([
    ['flat', THEMES['kinetic-depth']],
    ['plated', THEMES['kinetic-retro']],
  ])('shows every figure on the %s skin', (_name, theme) => {
    mockedTheme.mockReturnValue(theme);
    render(<CardStatRow stats={stats} />);

    for (const { label, value } of stats) {
      expect(screen.getByText(label)).toBeTruthy();
      expect(screen.getByText(value)).toBeTruthy();
    }
  });

  it('tints a label with its own colour on the flat skin only', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { rerender } = render(<CardStatRow stats={stats} />);
    expect(screen.getByText('Protein').style.color).toBe(normalizedColor('#ff0000'));

    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    rerender(<CardStatRow stats={[...stats]} />);
    expect(screen.getByText('Protein').style.color).not.toBe(normalizedColor('#ff0000'));
  });
});
