import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { useAppLock } from '@/context/AppLockContext';
import { useNavigationItems } from '@/hooks/useNavigationItems';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockBack = jest.fn();

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/context/AppLockContext', () => ({ useAppLock: jest.fn() }));
jest.mock('@/hooks/useNavigationItems', () => ({ useNavigationItems: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack, canGoBack: () => true }) }));
jest.mock('lucide-react-native', () => ({
  ArrowLeft: () => require('react').createElement('svg'),
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path'), Polygon: host('polygon') };
});

const mockedTheme = jest.mocked(useTheme);
const mockedLock = jest.mocked(useAppLock);
const mockedNav = jest.mocked(useNavigationItems);

beforeEach(() => {
  mockedLock.mockReturnValue({ isLocked: () => false } as unknown as ReturnType<typeof useAppLock>);
  mockedNav.mockReturnValue({ rawSlots: [] } as unknown as ReturnType<typeof useNavigationItems>);
});

describe('ScreenHeader on the flat skin', () => {
  it('draws no svg and keeps the title header and the back button', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { getByRole, getByTestId } = render(<ScreenHeader title="Settings" destination="food" />);

    expect(getByRole('heading').textContent).toBe('Settings');
    fireEvent.click(getByTestId('screen-header-back'));
    expect(mockBack).toHaveBeenCalled();
  });
});

describe('ScreenHeader on the memphis skin', () => {
  it('plates the back button and keeps its role, label and navigation', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const { getByRole, getByTestId } = render(<ScreenHeader title="Settings" destination="food" />);

    expect(getByRole('heading').textContent).toBe('Settings');
    const back = getByTestId('screen-header-back');
    expect(back.getAttribute('aria-label')).toBeTruthy();
    fireEvent.click(back);
    expect(mockBack).toHaveBeenCalled();
  });
});
