import { type TrackingFocus, tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { isCloudAvailable } from '@/services/cloud/cloudAvailability';
import { isTextReaderRequired } from '@/services/textReader';
import { isLiveLabelSupported } from '@/utils/liveLabelSupport';
import { offersLabelReader } from '@/utils/offersLabelReader';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';
import { isSupporterSellingEnabled } from '@/utils/supporter/supporterAvailability';

import type { WhatsNewContext } from './catalog';

export type WhatsNewFacts = {
  cycleTracking: boolean;
  onDeviceAiPossible: boolean;
  trackingFocus: TrackingFocus | null;
  hidesIntake: boolean | null;
  hasAi: boolean | null;
  canReadText: boolean | null;
  hasCamera: boolean;
};

function offersLabelScanWithoutAi(facts: WhatsNewFacts): boolean {
  return (
    isLiveLabelSupported &&
    facts.canReadText === true &&
    facts.hasCamera &&
    facts.trackingFocus !== null &&
    tracksNutrition(facts.trackingFocus) &&
    facts.hasAi === false
  );
}

function offersLabelReaderMissing(facts: WhatsNewFacts): boolean {
  return (
    isTextReaderRequired &&
    facts.canReadText !== null &&
    facts.trackingFocus !== null &&
    offersLabelReader({
      hasCamera: facts.hasCamera,
      trackingFocus: facts.trackingFocus,
      hasReader: facts.canReadText,
    })
  );
}

export function buildWhatsNewContext(facts: WhatsNewFacts): WhatsNewContext {
  const focus = facts.trackingFocus;

  return {
    cycleTracking: facts.cycleTracking,
    premium: isPremiumUiEnabled(),
    onDeviceAiPossible: facts.onDeviceAiPossible,
    supporter: isSupporterSellingEnabled(),
    dietBalance: focus !== null && tracksNutrition(focus) && facts.hidesIntake === false,
    trainingBalance: focus !== null && tracksWorkouts(focus),
    cloud: isCloudAvailable(),
    labelScanWithoutAi: offersLabelScanWithoutAi(facts),
    labelReaderMissing: offersLabelReaderMissing(facts),
  };
}
