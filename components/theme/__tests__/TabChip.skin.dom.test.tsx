import { fireEvent, render, screen } from '@testing-library/react';

import { TabChip } from '@/components/theme/TabChip';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

describe('TabChip skin', () => {
  it('draws no plate on the flat skin and keeps its semantics', () => {
    mockedTheme.mockReturnValue(depth);
    const onPress = jest.fn();
    const { container } = render(
      <TabChip label="Push" selected={false} role="radio" onPress={onPress} testID="tab" />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.queryByTestId('tab-surface')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Push' }).getAttribute('aria-checked')).toBe('false');
    fireEvent.click(screen.getByTestId('tab'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('plates only the selected tab on the memphis skin', () => {
    mockedTheme.mockReturnValue(retro);
    render(<TabChip label="Push" selected role="button" onPress={jest.fn()} testID="tab" />);

    expect(screen.getByTestId('tab-surface').style.paddingRight).toBe(
      `${retro.skin.plateOffset.sm}px`
    );
  });

  it('leaves an idle tab bare on the memphis skin unless it is outlined', () => {
    mockedTheme.mockReturnValue(retro);
    const tab = (outlinedIdle: boolean) => (
      <TabChip
        label="Legs"
        selected={false}
        role="button"
        onPress={jest.fn()}
        testID="tab"
        outlinedIdle={outlinedIdle}
      />
    );
    const { rerender } = render(tab(false));

    expect(screen.queryByTestId('tab-surface')).toBeNull();
    rerender(tab(true));
    expect(screen.getByTestId('tab-surface').style.paddingRight).toBe('0px');
  });
});
