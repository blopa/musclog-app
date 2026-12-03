import { useEffect, useRef, useSyncExternalStore } from 'react';

import { SpeechSetupDialog } from '@/components/speech/SpeechSetupDialog';
import { useLocalModel } from '@/hooks/useLocalModel';
import { useSettings } from '@/hooks/useSettings';
import { useSpeechAvailability } from '@/hooks/useSpeechAvailability';
import { localSpeechModelStores } from '@/services/localModels/modelStore';
import {
  closeSpeechSetup,
  getSpeechSetupView,
  hasSeenSpeechSetupOffer,
  markSpeechSetupOfferSeen,
  openSpeechSetup,
  subscribeSpeechSetupPrompt,
} from '@/services/speech/speechSetupPrompt';

export function SpeechSetupHost() {
  const view = useSyncExternalStore(
    subscribeSpeechSetupPrompt,
    getSpeechSetupView,
    getSpeechSetupView
  );

  const { isLoading, navCenterAction } = useSettings();
  const availability = useSpeechAvailability();
  const model = useLocalModel(localSpeechModelStores[availability.model ?? 'base']);
  const offerChecked = useRef(false);

  const offersDownload =
    !isLoading &&
    navCenterAction === 'voice' &&
    availability.readiness === 'needsDownload' &&
    availability.provider === 'local' &&
    model.state.kind === 'notInstalled';

  useEffect(() => {
    if (!offersDownload || offerChecked.current) {
      return;
    }

    offerChecked.current = true;
    void hasSeenSpeechSetupOffer().then(async (seen) => {
      if (seen) {
        return;
      }

      await markSpeechSetupOfferSeen();
      openSpeechSetup('offer');
    });
  }, [offersDownload]);

  return <SpeechSetupDialog visible={view.kind === 'dialog'} onClose={closeSpeechSetup} />;
}
