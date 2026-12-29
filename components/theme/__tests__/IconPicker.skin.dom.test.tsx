import { fireEvent, render } from '@testing-library/react';

import { IconPicker } from '@/components/theme/IconPicker';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-native-vector-icons/material-icons/static', () => 'span');
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ visible, children }: { visible: boolean; children: unknown }) =>
    visible ? children : null,
}));
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: React.ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);

describe('IconPicker on the flat skin', () => {
  it('shows the selected icon name and selects a tile', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const onSelect = jest.fn();
    const { container, getByText } = render(
      <IconPicker value="apple" onSelect={onSelect} label="Icon" />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(getByText('apple')).toBeTruthy();
    fireEvent.click(getByText('apple'));
  });
});

describe('IconPicker on the memphis skin', () => {
  it('plates the trigger and keeps the selected name', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const { container, getByText } = render(
      <IconPicker value="apple" onSelect={jest.fn()} label="Icon" />
    );

    expect(container.innerHTML).toContain(`${THEMES['kinetic-retro'].skin.outline.regular}px`);
    expect(getByText('apple')).toBeTruthy();
  });
});
