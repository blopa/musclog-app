import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SETTINGS } from '@/constants/settingDefinitions';
import { useSnackbar } from '@/context/SnackbarContext';
import { SettingsService } from '@/database/services/SettingsService';
import { isCloudAiBlockedForAge } from '@/services/aiAccess';
import { recordAiConsent } from '@/services/aiConsentRecord';
import { MINIMUM_CLOUD_AI_AGE } from '@/utils/ageGate';
import { hasCurrentAiConsent, type OwnAiProvider } from '@/utils/aiConsent';
import { handleError } from '@/utils/handleError';

export type GatedAiProvider = OwnAiProvider | 'gateway';

type Pending = { provider: GatedAiProvider; run: () => void };

export function useAiConsentGate() {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [pending, setPending] = useState<Pending | null>(null);

  const request = useCallback(
    async (provider: GatedAiProvider, run: () => void) => {
      try {
        if (provider === 'gateway') {
          if (await isCloudAiBlockedForAge()) {
            showSnackbar('error', t('common.ageGate.cloudAi', { age: MINIMUM_CLOUD_AI_AGE }));
            return;
          }
        } else if (
          hasCurrentAiConsent(await SettingsService.get(SETTINGS.aiConsentRecords), provider)
        ) {
          run();
          return;
        }
      } catch (error) {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(error, 'useAiConsentGate.request', { showSnackbar: false });
      }

      setPending({ provider, run });
    },
    [showSnackbar, t]
  );

  const confirm = useCallback(async () => {
    if (!pending) {
      return;
    }

    const { provider, run } = pending;
    setPending(null);

    try {
      await recordAiConsent(provider);
    } catch (error) {
      await handleError(error, 'useAiConsentGate.record');
      return;
    }

    run();
  }, [pending]);

  const cancel = useCallback(() => setPending(null), []);

  return { provider: pending?.provider ?? null, request, confirm, cancel };
}
