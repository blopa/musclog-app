import { fireEvent, render } from '@testing-library/react';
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
const retro = THEMES['kinetic-retro'];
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

describe('Switch on the memphis skin', () => {
  it('exposes the switch role, label and checked state', () => {
    mockedTheme.mockReturnValue(retro);
    const { getByRole } = render(
      <Switch value={true} onValueChange={jest.fn()} accessibilityLabel="Show notes" />
    );

    const sw = getByRole('switch');
    expect(sw.getAttribute('aria-label')).toBe('Show notes');
    expect(sw.getAttribute('aria-checked')).toBe('true');
  });

  it('reports aria-checked false when off', () => {
    mockedTheme.mockReturnValue(retro);
    const { getByRole } = render(
      <Switch value={false} onValueChange={jest.fn()} accessibilityLabel="Show notes" />
    );

    expect(getByRole('switch').getAttribute('aria-checked')).toBe('false');
  });

  it('calls onValueChange with the opposite value when pressed', () => {
    mockedTheme.mockReturnValue(retro);
    const onValueChange = jest.fn();
    const { getByRole } = render(
      <Switch value={false} onValueChange={onValueChange} accessibilityLabel="Show notes" />
    );

    fireEvent.click(getByRole('switch'));

    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('draws the check glyph only when on', () => {
    mockedTheme.mockReturnValue(retro);
    const { container, rerender } = render(
      <Switch value={true} onValueChange={jest.fn()} accessibilityLabel="Show notes" />
    );
    expect(container.querySelector('[data-icon="Check"]')).not.toBeNull();

    rerender(<Switch value={false} onValueChange={jest.fn()} accessibilityLabel="Show notes" />);
    expect(container.querySelector('[data-icon="Check"]')).toBeNull();
  });

  it('does not call onValueChange when disabled', () => {
    mockedTheme.mockReturnValue(retro);
    const onValueChange = jest.fn();
    const { getByRole } = render(
      <Switch
        value={false}
        disabled
        onValueChange={onValueChange}
        accessibilityLabel="Show notes"
      />
    );

    fireEvent.click(getByRole('switch'));

    expect(onValueChange).not.toHaveBeenCalled();
  });
});
