import { Platform } from 'react-native';

import { isStaticExport } from '@/constants/platform';
import { closeSentry, initializeSentry } from '@/sentry-init';
import {
  readRememberedCrashReportConsent,
  rememberCrashReportConsent,
} from '@/utils/crashReportConsent';

function startsWithTheApp(): boolean {
  return !isStaticExport && Platform.OS !== 'web';
}

export async function startCrashReportingAtLaunch(): Promise<void> {
  if (!startsWithTheApp()) {
    return;
  }

  try {
    const remembered = await readRememberedCrashReportConsent();

    if (remembered === false) {
      return;
    }

    initializeSentry();
  } catch {}
}

export async function syncCrashReporting(consent: boolean): Promise<void> {
  try {
    await rememberCrashReportConsent(consent);

    if (!consent) {
      await closeSentry();

      return;
    }

    if (startsWithTheApp()) {
      initializeSentry();
    }
  } catch {}
}
