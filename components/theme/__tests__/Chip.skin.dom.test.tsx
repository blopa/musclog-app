import { fireEvent, render, screen } from '@testing-library/react';

import { Chip } from '@/components/theme/Chip';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

describe('Chip skin', () => {
  it('renders the flat chip with no plate on the flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<Chip label="Push" selected onPress={jest.fn()} />);

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Push' }).textContent).toBe('Push');
  });

  it('draws the plate on a selected chip on the memphis skin and keeps its semantics', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    render(<Chip label="Push" selected onPress={onPress} testID="chip" />);

    const surface = screen.getByTestId('chip-surface');
    expect(surface.style.paddingRight).toBe(`${retro.skin.plateOffset.sm}px`);
    expect(screen.getByRole('radio', { name: 'Push' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('chip'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws no plate on an unselected chip on the memphis skin', () => {
    mockedTheme.mockReturnValue(retro);
    render(<Chip label="Legs" testID="chip" />);

    expect(screen.getByTestId('chip-surface').style.paddingRight).toBe('0px');
    expect(screen.getByRole('radio', { name: 'Legs' }).getAttribute('aria-checked')).toBe('false');
  });

  it('keeps disabled chips without a plate on the memphis skin', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    render(<Chip label="Legs" selected disabled onPress={onPress} testID="chip" />);

    expect(screen.getByTestId('chip-surface').style.paddingRight).toBe('0px');
    fireEvent.click(screen.getByTestId('chip'));
    expect(onPress).not.toHaveBeenCalled();
  });
});
