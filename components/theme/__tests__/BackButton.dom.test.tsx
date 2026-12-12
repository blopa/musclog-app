import { fireEvent, render, screen } from '@testing-library/react';

import { BackButton } from '@/components/theme/BackButton';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => ({ ArrowLeft: () => null }));

const mockedTheme = jest.mocked(useTheme);

describe('BackButton', () => {
  const retro = THEMES['kinetic-retro'];

  it.each([
    ['kinetic-depth', ''],
    ['kinetic-retro', `${retro.skin.plateOffset.sm}px`],
  ] as const)('goes back on %s, on a plate only when the skin has one', (themeId, offset) => {
    mockedTheme.mockReturnValue(THEMES[themeId]);
    const onPress = jest.fn();
    render(<BackButton onPress={onPress} testID="back" />);

    const button = screen.getByTestId('back');
    fireEvent.click(button);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-label')).toBeTruthy();
    expect((button.firstElementChild as HTMLElement | null)?.style.paddingBottom ?? '').toBe(
      offset
    );
  });
});
