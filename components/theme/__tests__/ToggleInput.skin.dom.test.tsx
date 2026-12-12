import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ToggleInput } from '@/components/theme/ToggleInput';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/components/decorativeSvgProps', () => ({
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
