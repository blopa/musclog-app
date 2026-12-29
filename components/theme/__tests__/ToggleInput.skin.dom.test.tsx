import { fireEvent, render } from '@testing-library/react';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => {
  const icon = (name: string) => () => require('react').createElement('svg', { 'data-icon': name });

  return new Proxy(
    { __esModule: true },
    {
      get: (target, name) =>
        name in target ? target[name as keyof typeof target] : icon(String(name)),
    }
  );
});
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

const items = (onValueChange: (v: boolean) => void, value = false) => [
  { key: 'notes', label: 'Show notes', value, onValueChange },
];

describe('ToggleInput on the flat skin', () => {
  it('draws no pill and keeps its label', () => {
    mockedTheme.mockReturnValue(depth);
    const { container, getByText } = render(<ToggleInput items={items(jest.fn())} />);

    expect(container.querySelector('svg')).toBeNull();
    expect(getByText('Show notes')).toBeTruthy();
  });
});

describe('ToggleInput on the memphis skin', () => {
  it('draws an outlined pill switch with its role and state', () => {
    mockedTheme.mockReturnValue(retro);
    const { getByRole } = render(<ToggleInput items={items(jest.fn(), true)} />);

    expect(getByRole('switch').getAttribute('aria-label')).toBe('Show notes');
  });

  it('toggles through its row when pressed', () => {
    mockedTheme.mockReturnValue(retro);
    const onValueChange = jest.fn();
    const { getByText } = render(<ToggleInput items={items(onValueChange)} />);

    fireEvent.click(getByText('Show notes'));
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});

describe('ToggleInput switch state on the memphis skin', () => {
  it('reports aria-checked true and false from the value', () => {
    mockedTheme.mockReturnValue(retro);
    const on = render(<ToggleInput items={items(jest.fn(), true)} />);

    expect(on.getByRole('switch').getAttribute('aria-checked')).toBe('true');
    on.unmount();

    const off = render(<ToggleInput items={items(jest.fn(), false)} />);
    expect(off.getByRole('switch').getAttribute('aria-checked')).toBe('false');
  });

  it('shows the check glyph only when on', () => {
    mockedTheme.mockReturnValue(retro);
    const on = render(<ToggleInput items={items(jest.fn(), true)} />);

    expect(on.getByRole('switch').querySelector('[data-icon="Check"]')).not.toBeNull();
    on.unmount();

    const off = render(<ToggleInput items={items(jest.fn(), false)} />);
    expect(off.getByRole('switch').querySelector('[data-icon="Check"]')).toBeNull();
  });

  it('draws one divider fewer than rows', () => {
    mockedTheme.mockReturnValue(retro);
    const twoItems = [
      { key: 'notes', label: 'Show notes', value: false, onValueChange: jest.fn() },
      { key: 'steps', label: 'Show steps', value: true, onValueChange: jest.fn() },
    ];
    const { container, getAllByRole } = render(<ToggleInput items={twoItems} />);

    expect(getAllByRole('switch')).toHaveLength(2);
    const dividers = Array.from(container.querySelectorAll('div')).filter(
      (d) => d.style.height === `${retro.skin.outline.regular}px` && d.textContent === ''
    );
    expect(dividers).toHaveLength(1);
  });
});
