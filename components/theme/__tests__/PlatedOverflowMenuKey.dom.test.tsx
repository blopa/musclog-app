import { render, screen } from '@testing-library/react';
import { MenuButton } from 'platework/src/components/MenuButton';

import { useTheme } from '@/hooks/useTheme';
import { resolveTheme } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const plated = resolveTheme('kinetic-scope', { isPlated: true });
const flat = resolveTheme('kinetic-scope', { isPlated: false });

function hasPlate(button: HTMLElement, offset: number) {
  return Array.from(button.querySelectorAll('div')).some(
    (part) =>
      part.style.paddingRight === `${offset}px` && part.style.paddingBottom === `${offset}px`
  );
}

it('leaves the flat overflow untouched', () => {
  jest.mocked(useTheme).mockReturnValue(flat);
  render(<MenuButton accessibilityLabel="Flat overflow" />);
  expect(
    hasPlate(screen.getByRole('button', { name: 'Flat overflow' }), plated.skin.plateOffset.sm)
  ).toBe(false);
});
