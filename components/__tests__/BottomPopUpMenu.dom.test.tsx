import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    children,
    footer,
    nestedModals,
  }: {
    children?: ReactNode;
    footer?: ReactNode;
    nestedModals?: ReactNode;
  }) => (
    <div>
      <div data-testid="popup-children">{children}</div>
      {footer}
      <div data-testid="popup-nested-modals">{nestedModals}</div>
    </div>
  ),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);

describe('BottomPopUpMenu', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
  });

  it('renders its items and passes nestedModals outside children', () => {
    const Icon = () => null;

    render(
      <BottomPopUpMenu
        visible
        title="Menu"
        items={[{ icon: Icon, title: 'First item', onPress: jest.fn() }]}
        nestedModals={<Text>Nested modal</Text>}
      />
    );

    const childrenContainer = screen.getByTestId('popup-children');
    const nestedContainer = screen.getByTestId('popup-nested-modals');
    expect(childrenContainer.contains(screen.getByText('First item'))).toBe(true);
    expect(childrenContainer.contains(screen.getByText('Nested modal'))).toBe(false);
    expect(nestedContainer.contains(screen.getByText('Nested modal'))).toBe(true);
  });
});
