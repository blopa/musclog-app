import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LockScreen } from '@/components/lock/LockScreen';
import { useOptionalAppLock } from '@/context/AppLockContext';
import { useTheme } from '@/hooks/useTheme';

export function AppLockOverlay() {
  const { t } = useTranslation();
  const theme = useTheme();
  const lock = useOptionalAppLock();
  if (!lock) {
    return null;
  }

  const locked = lock.isLocked('app');
  if (!locked && !lock.obscured) {
    return null;
  }

  return (
    <View
      className="absolute inset-0 items-center justify-center"
      style={{ zIndex: 9999, elevation: 9999, backgroundColor: theme.colors.background.primary }}
      accessibilityViewIsModal
    >
      {locked && !lock.pending ? (
        <LockScreen title={t('cycle.lock.appTitle')} description={t('cycle.lock.appDescription')} />
      ) : (
        <Lock size={32} color={theme.colors.text.tertiary} />
      )}
    </View>
  );
}
