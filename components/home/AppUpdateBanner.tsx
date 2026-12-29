import { X } from 'lucide-react-native';
import { IconButton } from 'platework/src/components/IconButton';
import { TextButton } from 'platework/src/components/TextButton';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Text, View } from 'react-native';

import { checkAppUpdate, dismissAppUpdate, isApkUpdateCheckEnabled } from '@/services/appUpdate';

const RELEASES_URL = 'https://github.com/blopa/musclog-app/releases/latest';

export function AppUpdateBanner() {
  const { t } = useTranslation();
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    const enabled = isApkUpdateCheckEnabled({
      platform: Platform.OS,
      flag: process.env.EXPO_PUBLIC_APK_UPDATE_CHECK,
      dev: __DEV__,
    });

    if (!enabled) {
      return;
    }

    const controller = new AbortController();
    void checkAppUpdate(controller.signal)
      .then((available) => {
        if (!controller.signal.aborted) {
          setVersion(available);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, []);

  if (!version) {
    return null;
  }

  const dismiss = () => {
    setVersion(null);
    void dismissAppUpdate(version).catch(() => {});
  };

  return (
    <SkinBox
      tone="info"
      className="flex-row items-center gap-2 rounded-card border border-border-light bg-bg-card px-4 py-2"
      testID="app-update-banner"
    >
      <View className="min-w-0 flex-1">
        <Text className="text-sm text-text-primary">{t('home.updateAvailable.message')}</Text>
        <TextButton
          label={t('home.updateAvailable.view')}
          onPress={() => {
            void Linking.openURL(RELEASES_URL).catch(() => {});
          }}
          testID="app-update-view"
        />
      </View>
      <IconButton
        icon={X}
        variant="ghost"
        accessibilityLabel={t('home.updateAvailable.dismiss')}
        onPress={dismiss}
        testID="app-update-dismiss"
      />
    </SkinBox>
  );
}
