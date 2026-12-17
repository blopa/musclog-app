/** @jest-environment jsdom */
import { renderHook } from '@testing-library/react';

import { useDisplayName } from '@/hooks/useDisplayName';
import { useSettings } from '@/hooks/useSettings';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));

const mockedUseSettings = jest.mocked(useSettings);

const withGuestUsername = (guestUsername: string) =>
  mockedUseSettings.mockReturnValue({ guestUsername } as unknown as ReturnType<typeof useSettings>);

describe('useDisplayName', () => {
  it("shows the profile's own name first", () => {
    withGuestUsername('StrongLifter4821');

    expect(renderHook(() => useDisplayName('Ana')).result.current).toBe('Ana');
  });

  it('shows the generated username when there is no profile', () => {
    withGuestUsername('StrongLifter4821');

    expect(renderHook(() => useDisplayName(undefined)).result.current).toBe('StrongLifter4821');
    expect(renderHook(() => useDisplayName(null)).result.current).toBe('StrongLifter4821');
  });

  it('treats an empty profile name as no name', () => {
    withGuestUsername('IronAthlete1234');

    expect(renderHook(() => useDisplayName('')).result.current).toBe('IronAthlete1234');
  });

  it('falls back to the translated guest label when nothing is stored', () => {
    withGuestUsername('');

    expect(renderHook(() => useDisplayName(null)).result.current).toBe('common.guest');
  });
});
