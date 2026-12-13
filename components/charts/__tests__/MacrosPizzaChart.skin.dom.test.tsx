import { render } from '@testing-library/react';

import { MacrosPizzaChart } from '@/components/theme/MacrosPizzaChart.web';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

describe('MacrosPizzaChart skin', () => {
  it('keeps the existing flat macro colours', () => {
    const theme = THEMES['kinetic-depth'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container, getByText } = render(
      <MacrosPizzaChart
        protein={1}
        carbs={1}
        fats={1}
        fiber={1}
        insightMessage={{ title: 'Balance', subtitle: 'Optimal' }}
      />
    );

    expect(getByText('Balance')).toBeTruthy();
    for (const macro of Object.values(theme.colors.macros)) {
      expect(container.innerHTML).toContain(macro.bg);
    }
  });

  it('draws outlined slices using the macro tones', () => {
    const theme = THEMES['kinetic-retro'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container, getByText } = render(
      <MacrosPizzaChart
        protein={1}
        carbs={1}
        fats={1}
        fiber={1}
        insightMessage={{ title: 'Balance', subtitle: 'Optimal' }}
      />
    );

    expect(getByText('Balance')).toBeTruthy();
    for (const tone of ['lilac', 'primary', 'yellow', 'pink'] as const) {
      expect(container.innerHTML).toContain(theme.skin.tones![tone].fill);
    }
    expect(container.innerHTML).toContain(theme.skin.outlineColor);
  });
});
