/**
 * @jest-environment jsdom
 */

import { renderHook, act } from '@testing-library/react';
import { Subject } from 'rxjs';

import type { SettingDefinition } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { handleError } from '@/utils/handleError';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { observe: jest.fn() },
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const setting: SettingDefinition<string> = {
  type: 'test_setting',
  defaultValue: 'default',
  parse: (raw) => raw ?? 'default',
  serialize: (value) => value,
} as SettingDefinition<string>;

describe('useObservedSetting', () => {
  let subject: Subject<string>;

  beforeEach(() => {
    jest.clearAllMocks();
    subject = new Subject<string>();
    (SettingsService.observe as jest.Mock).mockReturnValue(subject.asObservable());
  });

  it('starts with the default value and is loading', () => {
    const { result } = renderHook(() => useObservedSetting(setting, 'test.scope'));

    expect(result.current).toEqual({ value: 'default', isLoading: true });
    expect(SettingsService.observe).toHaveBeenCalledWith(setting);
  });

  it('takes the first emission and stops loading', () => {
    const { result } = renderHook(() => useObservedSetting(setting, 'test.scope'));

    act(() => subject.next('first'));

    expect(result.current).toEqual({ value: 'first', isLoading: false });
  });

  it('replaces the value on a later emission', () => {
    const { result } = renderHook(() => useObservedSetting(setting, 'test.scope'));

    act(() => subject.next('first'));
    act(() => subject.next('second'));

    expect(result.current).toEqual({ value: 'second', isLoading: false });
  });

  it('reports an error without a snackbar and stops loading', () => {
    const { result } = renderHook(() => useObservedSetting(setting, 'test.scope'));
    const error = new Error('read failed');

    act(() => subject.error(error));

    expect(handleError).toHaveBeenCalledWith(error, 'test.scope', { showSnackbar: false });
    expect(result.current).toEqual({ value: 'default', isLoading: false });
  });

  it('unsubscribes on unmount', () => {
    const { unmount } = renderHook(() => useObservedSetting(setting, 'test.scope'));

    expect(subject.observed).toBe(true);
    unmount();

    expect(subject.observed).toBe(false);
  });
});
