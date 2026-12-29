import { fireEvent, render, screen } from '@testing-library/react';
import { MoreHorizontal, MoreVertical, Share2, X } from 'lucide-react-native';
import { HeaderMenuButton } from 'platework/src/components/HeaderMenuButton';
import { IconButton } from 'platework/src/components/IconButton';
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

it('uses the same small offset in card, header and session overflow menus', () => {
  jest.mocked(useTheme).mockReturnValue(plated);
  const onPress = jest.fn();
  render(
    <>
      <MenuButton size="sm" accessibilityLabel="Card menu" onPress={onPress} />
      <HeaderMenuButton size="md" accessibilityLabel="Header menu" onPress={onPress} />
      <IconButton
        size="lg"
        icon={MoreVertical}
        variant="filled"
        accessibilityLabel="Session menu"
        onPress={onPress}
      />
      <MenuButton icon={MoreHorizontal} accessibilityLabel="Horizontal menu" onPress={onPress} />
    </>
  );

  for (const label of ['Card menu', 'Header menu', 'Session menu', 'Horizontal menu']) {
    const button = screen.getByRole('button', { name: label });
    expect(hasPlate(button, plated.skin.plateOffset.sm)).toBe(true);
    fireEvent.click(button);
  }
  expect(onPress).toHaveBeenCalledTimes(4);
});

it('leaves direct actions and the flat overflow untouched', () => {
  jest.mocked(useTheme).mockReturnValue(plated);
  const { rerender } = render(
    <>
      <MenuButton icon={Share2} accessibilityLabel="Share" />
      <IconButton icon={X} variant="ghost" accessibilityLabel="Close" />
    </>
  );
  for (const button of screen.getAllByRole('button')) {
    expect(hasPlate(button, plated.skin.plateOffset.sm)).toBe(false);
  }

  jest.mocked(useTheme).mockReturnValue(flat);
  rerender(<MenuButton accessibilityLabel="Flat overflow" />);
  expect(
    hasPlate(screen.getByRole('button', { name: 'Flat overflow' }), plated.skin.plateOffset.sm)
  ).toBe(false);
});
