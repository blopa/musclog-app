/** @jest-environment jsdom */
import { renderHook } from '@testing-library/react';
import { useRouter } from 'expo-router';

import { useNeedsSetup } from '@/hooks/useNeedsSetup';
import { useUser } from '@/hooks/useUser';
import { SETUP_METHOD_ROUTE, toHref } from '@/utils/onboardingRoutes';

jest.mock('expo-router', () => ({ useRouter: jest.fn() }));
jest.mock('@/hooks/useUser', () => ({ useUser: jest.fn() }));

const mockedUseRouter = jest.mocked(useRouter);
const mockedUseUser = jest.mocked(useUser);

describe('useNeedsSetup', () => {
  let navigate: jest.Mock;

  beforeEach(() => {
    navigate = jest.fn();
    mockedUseRouter.mockReturnValue({ navigate } as unknown as ReturnType<typeof useRouter>);
  });

  it('needs setup only when loading has finished and there is no user', () => {
    mockedUseUser.mockReturnValue({ user: null, isLoading: false } as unknown as ReturnType<
      typeof useUser
    >);
    const { result } = renderHook(() => useNeedsSetup());

    expect(result.current.needsSetup).toBe(true);
  });

  it('does not need setup while the user is still loading', () => {
    mockedUseUser.mockReturnValue({ user: null, isLoading: true } as unknown as ReturnType<
      typeof useUser
    >);
    const { result } = renderHook(() => useNeedsSetup());

    expect(result.current.needsSetup).toBe(false);
  });

  it('does not need setup when a user exists', () => {
    mockedUseUser.mockReturnValue({
      user: { id: 'user-1' },
      isLoading: false,
    } as unknown as ReturnType<typeof useUser>);
    const { result } = renderHook(() => useNeedsSetup());

    expect(result.current.needsSetup).toBe(false);
  });

  it('navigates to the setup method screen from finishSetup', () => {
    mockedUseUser.mockReturnValue({ user: null, isLoading: false } as unknown as ReturnType<
      typeof useUser
    >);
    const { result } = renderHook(() => useNeedsSetup());

    result.current.finishSetup();

    expect(navigate).toHaveBeenCalledWith(toHref(SETUP_METHOD_ROUTE));
  });
});
