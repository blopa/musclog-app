import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ children, footer }: { children?: ReactNode; footer?: ReactNode }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);

describe('BottomPopUpMenu', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
  });

  it('renders its items and the nested modals together', () => {
    const Icon = () => null;

    render(
      <BottomPopUpMenu
        visible
        title="Menu"
        items={[{ icon: Icon, title: 'First item', onPress: jest.fn() }]}
        nestedModals={<Text>Nested modal</Text>}
      />
    );

    expect(screen.getByText('First item')).toBeTruthy();
    expect(screen.getByText('Nested modal')).toBeTruthy();
  });
});
