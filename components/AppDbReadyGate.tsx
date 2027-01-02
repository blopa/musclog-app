import { ReactNode, useEffect, useState } from 'react';

import { ErrorFallbackScreen } from '@/components/ErrorFallbackScreen';
import { SplashLoading } from '@/components/SplashLoading';
import { getDbReadyError, waitForDbReady } from '@/database/dbReady';
import { loadAllLanguages } from '@/lang/bootLanguages';
import i18n from '@/lang/lang';
import { resolveInstallTheme } from '@/services/installTheme';
import { reloadApp } from '@/utils/app';
import { captureBootException } from '@/utils/bootErrorReporting';
import { isOnboardingCompleted } from '@/utils/onboardingService';
import { getSettingsMirror, hydrateSettingsMirror } from '@/utils/settingsMirror';

async function applyMirroredLanguage(): Promise<void> {
  const language = getSettingsMirror()?.language;
  if (!language || i18n.language === language) {
    return;
  }

  try {
    await i18n.changeLanguage(language);
  } catch (err) {
    captureBootException(err, 'AppDbReadyGate.applyMirroredLanguage');
  }
}

export function AppDbReadyGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<unknown>(() => getDbReadyError());

  useEffect(() => {
    let cancelled = false;

    const waitForCompletedUserDb = async () => {
      try {
        const settingsMirrorReady = hydrateSettingsMirror();

        if (await isOnboardingCompleted()) {
          await waitForDbReady();
        } else {
          await resolveInstallTheme();
        }

        await loadAllLanguages();
        await settingsMirrorReady;
        await applyMirroredLanguage();
      } catch (err) {
        captureBootException(err, 'AppDbReadyGate.waitForDbReady');
        if (!cancelled) {
          setError(err);
        }

        return;
      } finally {
        if (!cancelled && !getDbReadyError()) {
          setReady(true);
        }
      }
    };

    void waitForCompletedUserDb();

    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return <ErrorFallbackScreen error={error} resetError={() => void reloadApp()} />;
  }

  if (!ready) {
    return <SplashLoading />;
  }

  return <>{children}</>;
}
