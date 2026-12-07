import * as Sentry from '@sentry/react-native';
import * as Application from 'expo-application';
import * as Device from 'expo-device';

import { isStaticExport } from '@/constants/platform';
import { isProduction } from '@/utils/app';
import { scrubErrorText } from '@/utils/scrubErrorText';

let isInitialized = false;

export function initializeSentry() {
  if (isInitialized || isStaticExport) {
    return;
  }

  const appVersion = Application.nativeApplicationVersion ?? 'unknown';
  const phoneModel = Device.modelName ?? 'unknown';
  const enabled = isProduction() || process.env.EXPO_PUBLIC_SENTRY_IN_DEV === '1';

  Sentry.init({
    dsn: process.env.EXPO_PUBLIC_SENTRY_DSN ?? undefined,
    environment: isProduction() ? 'production' : 'development',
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
