import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { AI_CONSENT_VERSION, type AiConsentProvider, withAiConsentRecord } from '@/utils/aiConsent';
import { createSerialQueue } from '@/utils/serialQueue';

const consentQueue = createSerialQueue();

export function recordAiConsent(
  provider: AiConsentProvider,
  version: number = AI_CONSENT_VERSION
): Promise<void> {
  return consentQueue.run(async () => {
    const records = await SettingsService.get(SETTINGS.aiConsentRecords);

    await SettingsService.set(
      SETTINGS.aiConsentRecords,
      withAiConsentRecord(records ?? {}, provider, version, Date.now())
    );
  });
}
