import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useRef } from 'react';
import { Platform, View } from 'react-native';

import { DeferredAppBoot } from '@/components/DeferredAppBoot';
import { SPLASH_FADE_MS } from '@/constants/splash';
import { useBootColors } from '@/hooks/useBootColors';
import { captureBootException } from '@/utils/bootErrorReporting';
import { startCrashReportingAtLaunch } from '@/utils/crashReporting';
import { installGracefulFatalHandler } from '@/utils/fatalErrorStore';
import { hydrateSettingsMirror } from '@/utils/settingsMirror';
import { registerWebIconFonts } from '@/utils/webIconFonts';

SplashScreen.setOptions({
  duration: SPLASH_FADE_MS,
  fade: true,
});

void hydrateSettingsMirror();

// Crash handling, in this order: the graceful handler first, so Sentry (started next, when crash
// reports are on) wraps it, reports a fatal error and then hands it to the fatal-error screen
// instead of React Native closing the app. See utils/fatalErrorStore.ts.
if (Platform.OS !== 'web') {
  installGracefulFatalHandler();

  // Expo Router can otherwise hide the overlay before the app has laid out.
  void SplashScreen.preventAutoHideAsync().catch((error) =>
    captureBootException(error, 'RootLayout.preventSplashAutoHide')
  );
}

void startCrashReportingAtLaunch();

export default function RootLayout() {
  // Expo collects fonts per server render; route imports run outside that context.
  registerWebIconFonts();
  const colors = useBootColors();
  const splashHidden = useRef(false);

  const hideSplash = () => {
    if (splashHidden.current) {
      return;
    }

    splashHidden.current = true;
    void SplashScreen.hideAsync().catch((error) =>
      captureBootException(error, 'RootLayout.hideSplashScreen')
    );
  };

  return (
    <View onLayout={hideSplash} style={{ flex: 1, backgroundColor: colors.surfaceCard }}>
      <DeferredAppBoot />
      <Slot />
    </View>
  );
}
