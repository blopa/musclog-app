import { fireEvent, render } from '@testing-library/react';
import { Accordion } from 'platework/src/components/Accordion';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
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

jest.mock('react-native-reanimated', () => {
  return {
    __esModule: true,
    default: { View: 'div' },
    useSharedValue: (value: unknown) => ({ value }),
    useAnimatedStyle: () => ({}),
    withTiming: (value: unknown) => value,
  };
});

const mockedTheme = jest.mocked(useTheme);

describe('Accordion', () => {
  it('draws no plate on the flat skin and toggles on press', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const onToggle = jest.fn();
    const { container, getByText } = render(
      <Accordion title="Units" isOpen={false} onToggle={onToggle}>
        <span>body</span>
      </Accordion>
    );

    expect(container.querySelector('svg')).toBeNull();
    fireEvent.click(getByText('Units'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('plates the box on the memphis skin and keeps the title and toggle', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const onToggle = jest.fn();
    const { container, getByText } = render(
      <Accordion title="Units" count={2} isOpen onToggle={onToggle}>
        <span>body</span>
      </Accordion>
    );

    expect(container.innerHTML).toContain(`${THEMES['kinetic-retro'].skin.outline.regular}px`);
    expect(getByText('Units', { exact: false })).toBeTruthy();
    fireEvent.click(getByText('Units', { exact: false }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
