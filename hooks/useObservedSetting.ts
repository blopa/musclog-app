import { useEffect, useMemo, useState } from 'react';

import type { PlainSettingDefinition } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { handleError } from '@/utils/handleError';

export type UseObservedSettingResult<T> = { value: T; isLoading: boolean };

export function useObservedSetting<T>(
  setting: PlainSettingDefinition<T>,
  scope: string
): UseObservedSettingResult<T> {
  const [value, setValue] = useState<T>(setting.defaultValue);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const subscription = SettingsService.observe(setting).subscribe({
      next: (next) => {
        setValue(next);
        setIsLoading(false);
      },
      error: (error: Error) => {
        handleError(error, scope, { showSnackbar: false });
        setIsLoading(false);
      },
    });

    return () => subscription.unsubscribe();
  }, [setting, scope]);

  return useMemo(() => ({ value, isLoading }), [value, isLoading]);
}
