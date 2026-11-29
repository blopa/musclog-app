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

  Sentry.init({
    dsn: process.env.EXPO_PUBLIC_SENTRY_DSN ?? undefined,
    environment: isProduction() ? 'production' : 'development',
    // A development build sends nothing: a hot reload alone files crashes that no person can meet
    // (a re-evaluated React context, WatermelonDB's record cache), and they bury the real ones.
    // Set EXPO_PUBLIC_SENTRY_IN_DEV=1 to try the reporting itself.
    enabled: isProduction() || process.env.EXPO_PUBLIC_SENTRY_IN_DEV === '1',
    // Keep payloads intentionally minimal for privacy.
    sendDefaultPii: false,
    enableAutoSessionTracking: false,
    tracesSampleRate: 0,
    maxBreadcrumbs: 0,
    beforeBreadcrumb() {
      return null;
    },
    beforeSend(event) {
      // Keep only requested context fields.
      event.contexts = {
        app: {
          app_version: appVersion,
        },
        device: {
          model: phoneModel,
        },
      };

      // A message can quote the value that broke: take out what could be the person's.
      if (event.message) {
        event.message = scrubErrorText(event.message);
      }

      for (const exception of event.exception?.values ?? []) {
        if (exception.value) {
          exception.value = scrubErrorText(exception.value);
        }
      }

      // Grouping keys are our own fixed words, and are cleaned like a message all the same. A
      // message without one is grouped by its text: `captureMessage` (utils/sentry.ts) sends after
      // an await, so every message carries the same stack trace and Sentry would otherwise file
      // them all as one issue.
      const fingerprint = event.fingerprint ?? (event.message ? [event.message] : undefined);

      if (fingerprint) {
        event.fingerprint = fingerprint.map(scrubErrorText);
      }

      // Remove optional data we do not want to send.
      delete event.user; // User identity context (id/email/username/ip when present)
      delete event.request; // HTTP request metadata (URL, headers, method, etc.)
      delete event.server_name; // Host/device name identifier

      return event;
    },
  });

  isInitialized = true;
}

export function isSentryInitialized(): boolean {
  return isInitialized;
}

/** Shut Sentry down (native crash handler included) so nothing more is sent. */
export async function closeSentry(): Promise<void> {
  if (!isInitialized) {
    return;
  }

  isInitialized = false;

  try {
    await Sentry.close();
  } catch {
    // Nothing more to do: the switch is off either way.
  }
}
