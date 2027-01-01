/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';

import {
  AI_PROMPT_LANGUAGE_SETTING_TYPE,
  APP_LOCK_SCOPES_SETTING_TYPE,
  BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE,
  SHOW_DIET_BALANCE_SETTING_TYPE,
  UNITS_SETTING_TYPE,
} from '@/constants/settings';
import { SettingsProvider } from '@/context/SettingsContext';
import { useSettings } from '@/hooks/useSettings';
import { getPromptLanguage, setPromptLanguage } from '@/utils/promptLanguage';

type FakeSetting = { id: string; type: string; updatedAt: number; value: string };

let unsubscribeFn: jest.Mock;

const createMockObservable = (initialEmit: FakeSetting[]) => ({
  subscribe: (handlers: { error?: (e: unknown) => void; next: (v: FakeSetting[]) => void }) => {
    handlers.next(initialEmit);
    unsubscribeFn = jest.fn();
    return { unsubscribe: unsubscribeFn };
  },
});

const unitsSetting = (value: string): FakeSetting => ({
  id: '1',
  type: UNITS_SETTING_TYPE,
  updatedAt: 1,
  value,
});

const mockQuery = {
  observeWithColumns: jest.fn(),
};

const mockCollection = {
  query: jest.fn(() => mockQuery),
};

jest.mock('../../database/database-instance', () => ({
  database: {
    get: jest.fn(() => mockCollection),
  },
}));

const mockIsDbReady = jest.fn(() => true);

jest.mock('../../database/dbReady', () => ({
  isDbReady: () => mockIsDbReady(),
  waitForDbReady: jest.fn(() => Promise.resolve()),
}));

const mockGetSettingsMirror = jest.fn((): unknown => null);
const mockRecordSettingsMirror = jest.fn();

jest.mock('../../utils/settingsMirror', () => ({
  getSettingsMirror: () => mockGetSettingsMirror(),
  recordSettingsMirror: (next: unknown) => mockRecordSettingsMirror(next),
}));

const neverEmits = () => ({
  subscribe: () => {
    unsubscribeFn = jest.fn();
    return { unsubscribe: unsubscribeFn };
  },
});

jest.mock('../../constants/platform', () => ({
  isStaticExport: false,
}));

jest.mock('../../database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn().mockResolvedValue(''),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(SettingsProvider, null, children);

describe('useSettings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsDbReady.mockReturnValue(true);
    mockGetSettingsMirror.mockReturnValue(null);
    mockQuery.observeWithColumns.mockReturnValue(createMockObservable([]));
  });

  it('falls back to the locale default and isLoading false after first emit when no settings', async () => {
    const { result } = renderHook(() => useSettings(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.units).toBe('imperial');
    expect(result.current.weightUnit).toBe('lbs');
    expect(result.current.heightUnit).toBe('in');
  });

  it('returns imperial when settings emit value 1', async () => {
    mockQuery.observeWithColumns.mockReturnValue(createMockObservable([unitsSetting('1')]));

    const { result } = renderHook(() => useSettings(), { wrapper });

    await act(async () => {});
    expect(result.current.isLoading).toBe(false);
    expect(result.current.units).toBe('imperial');
    expect(result.current.weightUnit).toBe('lbs');
    expect(result.current.heightUnit).toBe('in');
  });

  it('returns metric when settings emit value 0', async () => {
    mockQuery.observeWithColumns.mockReturnValue(createMockObservable([unitsSetting('0')]));

    const { result } = renderHook(() => useSettings(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.units).toBe('metric');
  });

  it('applies the stored prompt language without touching the app language', async () => {
    mockQuery.observeWithColumns.mockReturnValue(
      createMockObservable([
        { id: '2', type: AI_PROMPT_LANGUAGE_SETTING_TYPE, updatedAt: 1, value: 'es-ES' },
      ])
    );

    const { result } = renderHook(() => useSettings(), { wrapper });

    await waitFor(() => {
      expect(result.current.promptLanguage).toBe('es-ES');
    });
    expect(getPromptLanguage()).toBe('es-ES');
    expect(result.current.language).toBe('en-US');
    setPromptLanguage('en-US');
  });

  it('reads registered boolean settings from the stored values', async () => {
    mockQuery.observeWithColumns.mockReturnValue(
      createMockObservable([
        { id: '2', type: SHOW_DIET_BALANCE_SETTING_TYPE, updatedAt: 1, value: 'false' },
        { id: '3', type: BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE, updatedAt: 1, value: 'true' },
      ])
    );

    const { result } = renderHook(() => useSettings(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.showDietBalance).toBe(false);
    expect(result.current.bleGenerateChartPayload).toBe(true);
  });

  it('unsubscribes on unmount', async () => {
    const { unmount } = renderHook(() => useSettings(), { wrapper });

    await waitFor(() => {
      expect(unsubscribeFn).toBeDefined();
    });

    unmount();
    expect(unsubscribeFn).toHaveBeenCalled();
  });

  it('handles error by falling back to the locale default and isLoading false', async () => {
    mockQuery.observeWithColumns.mockReturnValue({
      subscribe: (handlers: { error?: (e: unknown) => void; next: (v: FakeSetting[]) => void }) => {
        setTimeout(() => handlers.error!(new Error('db error')), 0);
        unsubscribeFn = jest.fn();
        return { unsubscribe: unsubscribeFn };
      },
    });

    const { result } = renderHook(() => useSettings(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.units).toBe('imperial');
  });

  describe('settings mirror', () => {
    it('starts from the mirrored theme, language, units and trackingFocus before the table emits', async () => {
      mockGetSettingsMirror.mockReturnValue({
        theme: 'kinetic-volt',
        themePlated: true,
        themeBackground: false,
        language: 'pt-BR',
        units: 'metric',
        appLockScopesRaw: '',
        trackingFocus: 'workout',
        dayStartMinutes: 0,
      });
      mockQuery.observeWithColumns.mockReturnValue(neverEmits());

      const { result } = renderHook(() => useSettings(), { wrapper });

      expect(result.current.isLoading).toBe(true);
      expect(result.current.theme).toBe('kinetic-volt');
      expect(result.current.themePlated).toBe(true);
      expect(result.current.themeBackground).toBe(false);
      expect(result.current.language).toBe('pt-BR');
      expect(result.current.units).toBe('metric');
      expect(result.current.trackingFocus).toBe('workout');
    });

    it('writes every value read from the table back to the mirror', async () => {
      mockQuery.observeWithColumns.mockReturnValue(
        createMockObservable([
          unitsSetting('0'),
          { id: '2', type: APP_LOCK_SCOPES_SETTING_TYPE, updatedAt: 1, value: 'cycle' },
        ])
      );

      const { result } = renderHook(() => useSettings(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
      expect(mockRecordSettingsMirror).toHaveBeenCalledWith({
        theme: 'system',
        themePlated: null,
        themeBackground: null,
        language: 'en-US',
        units: 'metric',
        appLockScopesRaw: 'cycle',
        trackingFocus: 'both',
        dayStartMinutes: 0,
      });
    });
  });

  describe('appLockScopesPending', () => {
    it('is true while loading with no mirror, and clears once the table is read', async () => {
      let emit!: (settings: FakeSetting[]) => void;
      mockQuery.observeWithColumns.mockReturnValue({
        subscribe: (handlers: { next: (v: FakeSetting[]) => void }) => {
          emit = handlers.next;
          unsubscribeFn = jest.fn();
          return { unsubscribe: unsubscribeFn };
        },
      });

      const { result } = renderHook(() => useSettings(), { wrapper });

      expect(result.current.appLockScopesPending).toBe(true);
      await waitFor(() => {
        expect(emit).toBeDefined();
      });

      emit([{ id: '1', type: APP_LOCK_SCOPES_SETTING_TYPE, updatedAt: 1, value: 'app' }]);

      await waitFor(() => {
        expect(result.current.appLockScopesPending).toBe(false);
      });
      expect(result.current.appLockScopes).toEqual(['app']);
    });

    it('trusts the mirrored scopes while loading', () => {
      mockGetSettingsMirror.mockReturnValue({
        theme: 'system',
        themePlated: null,
        themeBackground: null,
        language: 'en-US',
        units: 'metric',
        appLockScopesRaw: 'app',
        trackingFocus: 'both',
        dayStartMinutes: 0,
      });
      mockQuery.observeWithColumns.mockReturnValue(neverEmits());

      const { result } = renderHook(() => useSettings(), { wrapper });

      expect(result.current.appLockScopesPending).toBe(false);
      expect(result.current.appLockScopes).toEqual(['app']);
    });

    it('is false for an install whose database was not ready at mount', () => {
      mockIsDbReady.mockReturnValue(false);
      mockQuery.observeWithColumns.mockReturnValue(neverEmits());

      const { result } = renderHook(() => useSettings(), { wrapper });

      expect(result.current.isLoading).toBe(true);
      expect(result.current.appLockScopesPending).toBe(false);
    });
  });
});
