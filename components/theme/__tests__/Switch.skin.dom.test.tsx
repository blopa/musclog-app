import { render } from '@testing-library/react';
import { Switch } from 'platework/src/components/Switch';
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
const depth = THEMES['kinetic-depth'];

describe('Switch on the flat skin', () => {
  it('renders a switch without a drawn check glyph', () => {
    mockedTheme.mockReturnValue(depth);
    const { container, getByLabelText } = render(
      <Switch value={true} onValueChange={jest.fn()} accessibilityLabel="Show notes" />
    );

    expect(getByLabelText('Show notes')).toBeTruthy();
    expect(container.querySelector('[data-icon="Check"]')).toBeNull();
  });
});
