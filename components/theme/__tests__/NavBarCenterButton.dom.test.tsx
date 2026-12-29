import { render, screen } from '@testing-library/react';
import { NavBarCenterButton } from 'platework/src/components/NavBarCenterButton';
import type { ReactNode } from 'react';

jest.mock('react-native', () => ({
  ...jest.requireActual('react-native-web'),
  View: ({ children, pointerEvents }: { children?: ReactNode; pointerEvents?: string }) =>
    require('react').createElement('div', { 'data-pointer-events': pointerEvents }, children),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').darkTheme,
}));

const Icon = () => <svg data-testid="icon" />;

describe('NavBarCenterButton', () => {
  it('keeps the icon out of the touch, since it is replaced under a held finger', () => {
    render(<NavBarCenterButton icon={Icon as never} accessibilityLabel="Camera" active={false} />);

    expect(screen.getByTestId('icon').parentElement?.dataset.pointerEvents).toBe('box-only');
  });
});
