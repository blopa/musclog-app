import { TriangleAlert } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { clearFatalError, getFatalError, subscribeFatalError } from '@/utils/fatalErrorStore';

export function FatalErrorOverlay() {
  const fatal = useSyncExternalStore(subscribeFatalError, getFatalError, getFatalError);

  if (!fatal) {
    return null;
  }

  return <FatalErrorScreen />;
}

function restartAfterFatalError(): void {
  clearFatalError();
  const { reloadApp } = require('@/utils/app') as typeof import('@/utils/app');

  void reloadApp();
}

function FatalErrorScreen() {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View
      className="absolute inset-0 items-center justify-center gap-4 p-6"
      style={{ zIndex: 10000, elevation: 10000, backgroundColor: theme.colors.background.primary }}
      accessibilityViewIsModal
    >
      <TriangleAlert size={theme.iconSize.xl} color={theme.colors.text.secondary} />
      <Text
        className="text-center text-xl font-semibold text-text-primary"
        accessibilityRole="header"
      >
        {t('errors.somethingWentWrong')}
      </Text>
      <Button
        label={t('errors.reload')}
        onPress={restartAfterFatalError}
        variant="accent"
        style={{ alignSelf: 'center' }}
      />
    </View>
  );
}
