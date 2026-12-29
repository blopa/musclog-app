import { render } from '@testing-library/react';
import { contrastRatio } from 'platework/theme/color';

import { MacroSplitBar } from '@/components/onboarding/MacroResults';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme } from '@/theme';
import { THEME_IDS } from '@/theme.registry';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String }),
}));

const macros = [
  { macro: 'protein' as const, label: 'Protein', initial: 'P', grams: 180, pct: 27 },
  { macro: 'carbs' as const, label: 'Carbs', initial: 'C', grams: 300, pct: 44 },
  { macro: 'fat' as const, label: 'Fats', initial: 'F', grams: 80, pct: 29 },
];

const toHex = (rgb: string) =>
  `#${rgb
    .match(/\d+/g)!
    .slice(0, 3)
    .map((part) => Number(part).toString(16).padStart(2, '0'))
    .join('')}`;

describe('MacroSplitBar legend', () => {
  it.each(THEME_IDS)('stays readable on %s with the plated style on', (themeId) => {
    const theme = resolveTheme(themeId, { isPlated: true });
    jest.mocked(useTheme).mockReturnValue(theme);
    const { getByText } = render(<MacroSplitBar macros={macros} />);

    for (const { initial, pct } of macros) {
      const label = getByText(new RegExp(`^${initial}\\s*${pct}%$`));

      expect(
        contrastRatio(toHex(label.style.color), theme.colors.background.primary)
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
