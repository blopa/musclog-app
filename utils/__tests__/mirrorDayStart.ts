import { recordSettingsMirror } from '@/utils/settingsMirror';

export function mirrorDayStart(dayStartMinutes: number): void {
  recordSettingsMirror({
    theme: 'system',
    themePlated: null,
    themeBackground: null,
    language: 'en-US',
    units: 'metric',
    appLockScopesRaw: '',
    trackingFocus: 'both',
    dayStartMinutes,
  });
}
