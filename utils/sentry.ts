import type { CaptureContext, EventHint, SeverityLevel } from '@sentry/core';
import * as Sentry from '@sentry/react-native';

import i18n from '@/lang/lang';
import { initializeSentry } from '@/sentry-init';
import { readRememberedCrashReportConsent } from '@/utils/crashReportConsent';
import { showSnackbar } from '@/utils/snackbarService';

function readConsentSetting(): Promise<boolean> {
  const { SettingsService } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/database/services/SettingsService') as typeof import('@/database/services/SettingsService');

  return SettingsService.getAnonymousBugReport();
}

async function checkConsentAndInitialize(notifyOnFailure = true): Promise<boolean> {
  try {
    const settings = await readConsentSetting();

    if (!settings) {
      return false;
    }

    initializeSentry();

    return true;
  } catch (_) {
    const remembered = await readRememberedCrashReportConsent();

    if (notifyOnFailure) {
      showSnackbar('error', i18n.t('errors.databaseError.title'), {
        subtitle: i18n.t('errors.databaseError.description'),
      });
    }

    if (remembered === false) {
      return false;
    }

    initializeSentry();

    return true;
  }
}

export const captureException = async (exception: unknown, hint?: EventHint) => {
  const hasConsent = await checkConsentAndInitialize();
  if (hasConsent) {
    Sentry.captureException(exception, hint);
  }
};

export const captureMessage = async (
  message: string,
  captureContext?: CaptureContext | SeverityLevel,
  { notifyOnFailure = true }: { notifyOnFailure?: boolean } = {}
) => {
  const hasConsent = await checkConsentAndInitialize(notifyOnFailure);
  if (hasConsent) {
    Sentry.captureMessage(message, captureContext);
  }
};

export function reportMessage(
  message: string,
  captureContext?: CaptureContext | SeverityLevel
): void {
  captureMessage(message, captureContext, { notifyOnFailure: false }).catch(() => {});
}
