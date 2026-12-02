import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { useLocalModel } from '@/hooks/useLocalModel';
import { useSettings } from '@/hooks/useSettings';
import { localSpeechModelStores } from '@/services/localModels/modelStore';
import { speechModelReading } from '@/services/speech/speechAvailabilityService';
import {
  getSystemSpeechProbe,
  refreshSystemSpeechProbe,
  subscribeSystemSpeechProbe,
} from '@/services/speech/systemSpeechProbe';
import { deriveSpeechAvailability, type SpeechAvailability } from '@/utils/speechAvailability';
import { browserHasSpeechRecognition } from '@/utils/voiceInput';

export function useSpeechAvailability(): SpeechAvailability {
  const { speechEngine, speechLocalModel } = useSettings();
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const subscribe = useCallback(
    (listener: () => void) => subscribeSystemSpeechProbe(listener, () => language),
    [language]
  );
  const system = useSyncExternalStore(subscribe, getSystemSpeechProbe, getSystemSpeechProbe);

  useEffect(() => {
    void refreshSystemSpeechProbe(language);
  }, [language]);

  const tiny = useLocalModel(localSpeechModelStores.tiny);
  const base = useLocalModel(localSpeechModelStores.base);
  const small = useLocalModel(localSpeechModelStores.small);

  return useMemo(
    () =>
      deriveSpeechAvailability({
        platform: Platform,
        choice: speechEngine,
        preferredModel: speechLocalModel,
        system,
        browserHasSpeech: browserHasSpeechRecognition(),
        models: {
          tiny: speechModelReading('tiny', tiny),
          base: speechModelReading('base', base),
          small: speechModelReading('small', small),
        },
      }),
    [speechEngine, speechLocalModel, system, tiny, base, small]
  );
}
