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

describe('ListRow on the memphis skin', () => {
  it('wraps the icon tile in a sticker and keeps role, label and press', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    mockedCramped.mockReturnValue(false);
    const onPress = jest.fn();
    const { container, getByRole } = render(
      <ListRow title="Units" icon={Star} onPress={onPress} accessibilityLabel="Units row" />
    );

    const row = getByRole('button');
    expect(row.getAttribute('aria-label')).toBe('Units row');
    expect(container.querySelector('svg')).not.toBeNull();
    expect(
      Array.from(row.querySelectorAll('div')).some((d) => d.style.paddingBottom === '4px')
    ).toBe(true);
    fireEvent.click(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('drops the sticker when the layout is cramped and keeps the plain icon', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    mockedCramped.mockReturnValue(true);
    const { getByRole } = render(<ListRow title="Units" icon={Star} />);

    const cramped = getByRole('button').querySelectorAll('svg').length;
    expect(getByRole('button').textContent).toContain('Units');
    expect(cramped).toBe(2);
  });

  it('forwards stickerTone and stickerTilt and applies display font on card titles', () => {
    const retro = THEMES['kinetic-retro'];
    mockedTheme.mockReturnValue(retro);
    mockedCramped.mockReturnValue(false);
    const { getByRole, getByText } = render(
      <ListRow
        variant="card"
        title="Copy a previous day"
        icon={Star}
        stickerTone="cyan"
        stickerTilt={-3}
        onPress={jest.fn()}
      />
    );

    const row = getByRole('button');
    expect(row.querySelector('[data-icon]')?.getAttribute('data-color')).toBe(
      retro.skin.tones?.cyan.ink
    );
    const tilted = Array.from(row.querySelectorAll<HTMLElement>('div')).some((d) =>
      d.style.transform.includes('rotate(-3deg)')
    );
    expect(tilted).toBe(true);
    expect((getByText('Copy a previous day') as HTMLElement).style.fontStyle).toBe('italic');
  });
});

const plates = (root: Element) =>
  Array.from(root.querySelectorAll('div')).filter((d) => d.style.paddingBottom === '4px').length;

describe.each(['card', 'filled'] as const)('a %s ListRow on the memphis skin', (variant) => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    mockedCramped.mockReturnValue(false);
  });

  it('stands on a plate like every other box, and keeps its role and test id', () => {
    const onPress = jest.fn();
    const { getByRole } = render(
      <ListRow variant={variant} title="AI behavior" onPress={onPress} testID="row" />
    );

    const row = getByRole('button');
    expect(row.getAttribute('data-testid')).toBe('row');
    expect(plates(row)).toBeGreaterThan(0);
    fireEvent.click(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('marks the chosen row with the accent fill and an ink that reads on it', () => {
    const { getAllByRole } = render(
      <>
        <ListRow variant={variant} title="Chosen" selected onPress={jest.fn()} />
        <ListRow variant={variant} title="Other" selected={false} onPress={jest.fn()} />
      </>
    );

    const [chosen, other] = getAllByRole('radio');
    const { tones } = THEMES['kinetic-retro'].skin;
    const colorOf = (row: Element) => row.querySelector('[data-icon]')?.getAttribute('data-color');
    expect(colorOf(chosen)).toBe(tones?.primary.ink);
    expect(colorOf(other)).toBe(THEMES['kinetic-retro'].colors.text.tertiary);
  });
});

it('groups the row without an extra row plate and plates only the passive chevron', () => {
  mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
  mockedCramped.mockReturnValue(false);
  const onPress = jest.fn();
  const { getByRole } = render(<ListRow variant="grouped" title="Units" onPress={onPress} />);

  const row = getByRole('button');
  const chevron = row.querySelector('[aria-hidden="true"]');
  expect(chevron).not.toBeNull();
  expect(plates(chevron!)).toBe(1);
  expect(plates(row)).toBe(1);
  expect(row.querySelector('[role="button"]')).toBeNull();
  fireEvent.click(row);
  expect(onPress).toHaveBeenCalledTimes(1);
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

  it('fills the row on the memphis skin and leaves the other stickers neutral', () => {
    const retro = THEMES['kinetic-retro'];
    mockedTheme.mockReturnValue(retro);
    const [chosen, other] = renderPicker();
    const { tones } = retro.skin;

    expect((chosen as HTMLElement).style.backgroundColor).not.toBe('');
    expect((other as HTMLElement).style.backgroundColor).toBe('');
    expect(iconColor(chosen)).toBe(tones?.yellow.ink);
    expect(iconColor(other)).toBe(tones?.dark.ink);
    expect(chosen.querySelectorAll('[data-icon]').length).toBe(2);
    expect(other.querySelectorAll('[data-icon]').length).toBe(1);
  });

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
