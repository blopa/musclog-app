import * as Sentry from '@sentry/react-native';
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { isStaticExport } from '@/constants/platform';
import { isProduction } from '@/utils/app';
import { scrubErrorText } from '@/utils/scrubErrorText';

let isInitialized = false;

function isLocalWebHost(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.location) {
    return false;
  }

  if (window.location.protocol === 'file:') {
    return true;
  }

  const host = (window.location.hostname ?? '').toLowerCase();

  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    /^127(?:\.\d{1,3}){3}$/.test(host) ||
    host === '::1' ||
    host === '[::1]' ||
    host === '0.0.0.0'
  );
}

export function initializeSentry() {
  if (isInitialized || isStaticExport) {
    return;
  }

  const appVersion = Application.nativeApplicationVersion ?? 'unknown';
  const phoneModel = Device.modelName ?? 'unknown';
  const isIosSimulator = Platform.OS === 'ios' && !Device.isDevice;
  const isLiveProduction =
    isProduction() &&
    !isLocalWebHost() &&
    !isIosSimulator &&
    process.env.EXPO_PUBLIC_SCREENSHOT_MODE !== '1';
  const enabled = isLiveProduction || process.env.EXPO_PUBLIC_SENTRY_IN_DEV === '1';

  Sentry.init({
    dsn: process.env.EXPO_PUBLIC_SENTRY_DSN ?? undefined,
    environment: isLiveProduction ? 'production' : 'development',
    enabled,
    // @sentry/react-native's native Android SDK never reads `enabled`; only this keeps it from
    // starting and reporting an ANR from ApplicationExitInfo on its own.
    enableNative: enabled,
    sendDefaultPii: false,
    enableAutoSessionTracking: false,
    tracesSampleRate: 0,
    maxBreadcrumbs: 0,
    beforeBreadcrumb() {
      return null;
    },
    beforeSend(event) {
      event.contexts = {
        app: {
          app_version: appVersion,
        },
        device: {
          model: phoneModel,
        },
      };

      if (event.message) {
        event.message = scrubErrorText(event.message);
      }

      for (const exception of event.exception?.values ?? []) {
        if (exception.value) {
          exception.value = scrubErrorText(exception.value);
        }
      }

      const fingerprint = event.fingerprint ?? (event.message ? [event.message] : undefined);

      if (fingerprint) {
        event.fingerprint = fingerprint.map(scrubErrorText);
      }

      delete event.user;
      delete event.request;
      delete event.server_name;

      return event;
    },
  });

  isInitialized = true;
}

export function isSentryInitialized(): boolean {
  return isInitialized;
}

export async function closeSentry(): Promise<void> {
  if (!isInitialized) {
    return;
  }

  isInitialized = false;

  try {
    await Sentry.close();
  } catch {}
}
