import { useMemo } from 'react';
import { Platform } from 'react-native';

import { useHasCamera } from '@/components/CameraView';
import { HOME_ACTIONS } from '@/components/home/homeActions';
import { HOME_ACTION_KEYS, HomeActionKey } from '@/constants/homeActions';
import { useSettings } from '@/hooks/useSettings';

export function useAvailableHomeActions(): readonly HomeActionKey[] {
  const { isAiConfigured, isAiMealPhotoEnabled } = useSettings();
  const hasCamera = useHasCamera();

  return useMemo(() => {
    const context = {
      isAiConfigured,
      isAiMealPhotoEnabled,
      isWeb: Platform.OS === 'web',
      hasCamera,
    };
    return HOME_ACTION_KEYS.filter((key) => HOME_ACTIONS[key].isAvailable(context));
  }, [isAiConfigured, isAiMealPhotoEnabled, hasCamera]);
}
