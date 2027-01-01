import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useHasCamera } from '@/components/CameraView';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { HOME_ROUTE } from '@/components/navigation/navDestinations';
import { ScreenLayout } from '@/components/ScreenLayout';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { useAppLock } from '@/context/AppLockContext';
import { useSmartCamera } from '@/context/SmartCameraContext';
import { useSettings } from '@/hooks/useSettings';
import { skipWhatsNewThisSession } from '@/hooks/useWhatsNewAutoFlow';

export function CameraLaunch() {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const hasCamera = useHasCamera();
  const { openCamera } = useSmartCamera();
  const { isLoading } = useSettings();
  const { isLocked, pending } = useAppLock();
  const locked = isLocked('nutrition');
  const hasOpened = useRef(false);
  const hasClosed = useRef(false);

  const goHome = useCallback(() => router.replace(HOME_ROUTE), [router]);

  const leave = useCallback(() => {
    hasClosed.current = true;
    if (navigation.isFocused()) {
      goHome();
    }
  }, [navigation, goHome]);

  useFocusEffect(
    useCallback(() => {
      if (hasClosed.current) {
        goHome();
      }
    }, [goHome])
  );

  const open = useEffectEvent(() => {
    hasOpened.current = true;
    skipWhatsNewThisSession();
    if (hasCamera) {
      openCamera({
        showBarcodeTextSearch: true,
        onClose: leave,
        mode: mode === 'label' ? 'ai-label-scan' : undefined,
      });
    } else {
      leave();
    }
  });

  useEffect(() => {
    if (!hasOpened.current && !locked && !isLoading) {
      open();
    }
  }, [locked, isLoading]);

  if (!pending && locked) {
    return (
      <ScreenLayout>
        <ScreenHeader title={t('camera.title')} lockArea="nutrition" onBack={goHome} />
        <AreaLockGate area="nutrition">{null}</AreaLockGate>
      </ScreenLayout>
    );
  }

  return <ScreenLayout>{null}</ScreenLayout>;
}
