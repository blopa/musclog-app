import { fireEvent, render } from '@testing-library/react';
import { Star } from 'lucide-react-native';
import { ListRow } from 'platework/src/components/ListRow';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => {
  const icon = ({ color }: { color?: string }) =>
    require('react').createElement('svg', { 'data-icon': 'true', 'data-color': color });

  return new Proxy(
    { __esModule: true },
    { get: (target, name) => (name in target ? target[name as keyof typeof target] : icon) }
  );
});
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn() }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
    Polygon: host('polygon'),
    Circle: host('circle'),
    G: host('g'),
  };
});

const mockedTheme = jest.mocked(useTheme);
const mockedCramped = jest.mocked(useIsCramped);

describe('ListRow on the flat skin', () => {
  it('draws no sticker and keeps role, press and title', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    mockedCramped.mockReturnValue(false);
    const onPress = jest.fn();
    const { container, getByRole } = render(
      <ListRow title="Units" icon={Star} onPress={onPress} />
    );

    expect(getByRole('button').textContent).toContain('Units');
    expect(container.querySelector('[data-icon]')).not.toBeNull();
    expect(container.querySelectorAll('svg').length).toBe(2);
    expect(
      Array.from(container.querySelectorAll('div')).some((d) => d.style.paddingBottom !== '')
    ).toBe(false);
    fireEvent.click(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('a picked row in a grouped picker', () => {
  const renderPicker = () =>
    render(
      <>
        <ListRow variant="grouped" title="Chosen" icon={Star} selected onPress={jest.fn()} />
        <ListRow variant="grouped" title="Other" icon={Star} selected={false} onPress={jest.fn()} />
      </>
    ).getAllByRole('radio');
  const iconColor = (row: Element) => row.querySelector('[data-icon]')?.getAttribute('data-color');

  beforeEach(() => mockedCramped.mockReturnValue(false));

  it('colours its icon and adds a check badge on the flat skin', () => {
    const flat = THEMES['kinetic-depth'];
    mockedTheme.mockReturnValue(flat);
    const [chosen, other] = renderPicker();

    expect(iconColor(chosen)).toBe(flat.colors.accent.primary);
    expect(iconColor(other)).toBe(flat.colors.text.secondary);
    expect(chosen.querySelectorAll('[data-icon]').length).toBe(2);
    expect(other.querySelectorAll('[data-icon]').length).toBe(1);
  });
});
