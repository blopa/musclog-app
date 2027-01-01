import { useRouter } from 'expo-router';
import { Megaphone } from 'lucide-react-native';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useHasCamera } from '@/components/CameraView';
import { useMenstrualCycleContext } from '@/components/MenstrualCycleContext';
import { WhatsNewModal } from '@/components/whatsNew/WhatsNewModal';
import { tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { whatsNewReleases } from '@/data/whatsNew/releases';
import { useCanReadText } from '@/hooks/useCanReadText';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useOnDeviceStatus } from '@/hooks/useOnDeviceStatus';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { isCloudAvailable } from '@/services/cloud/cloudAvailability';
import { isTextReaderRequired } from '@/services/textReader';
import { getAppVersion } from '@/utils/appVersion';
import { offersLabelReader } from '@/utils/offersLabelReader';
import { hasLocalAiOption } from '@/utils/onDeviceStatus';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';
import { isSupporterSellingEnabled } from '@/utils/supporter/supporterAvailability';
import { selectReplayFlow } from '@/utils/whatsNew/flow';
import { offersLabelScanWithoutAi } from '@/utils/whatsNew/labelScanWithoutAi';

export function WhatsNewCard() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const { isActive: cycleTracking } = useMenstrualCycleContext();
  const { trackingFocus, isAiConfigured } = useSettings();
  const hasCamera = useHasCamera();
  const canReadText = useCanReadText();
  const hidesIntake = useHidesIntake();
  const onDeviceStatus = useOnDeviceStatus({ refresh: true });
  const onDeviceAiPossible = hasLocalAiOption(onDeviceStatus);
  const flow = useMemo(
    () =>
      selectReplayFlow({
        releases: whatsNewReleases,
        currentVersion: getAppVersion(),
        context: {
          cycleTracking,
          premium: isPremiumUiEnabled(),
          onDeviceAiPossible,
          supporter: isSupporterSellingEnabled(),
          dietBalance: tracksNutrition(trackingFocus) && !hidesIntake,
          trainingBalance: tracksWorkouts(trackingFocus),
          cloud: isCloudAvailable(),
          labelScanWithoutAi: offersLabelScanWithoutAi({
            hasCamera,
            trackingFocus,
            hasAi: isAiConfigured,
            canReadText,
          }),
          labelReaderMissing:
            isTextReaderRequired &&
            offersLabelReader({ hasCamera, trackingFocus, hasReader: canReadText }),
        },
      }),
    [
      cycleTracking,
      onDeviceAiPossible,
      trackingFocus,
      hidesIntake,
      hasCamera,
      isAiConfigured,
      canReadText,
    ]
  );
  const [openedFlow] = useKeyedState(() => flow, [visible]);

  if (!visible && !flow.pages.length) {
    return null;
  }

  return (
    <>
      <SettingsCard
        icon={<Megaphone size={theme.iconSize['2xl']} color={theme.colors.accent.primary} />}
        title={t('whatsNew.settingsCard.title')}
        subtitle={t('whatsNew.settingsCard.subtitle')}
        onPress={() => setVisible(true)}
      />
      <WhatsNewModal
        visible={visible}
        flow={visible ? openedFlow : flow}
        onDismiss={() => setVisible(false)}
        onNavigate={(route) => router.navigate(route)}
      />
    </>
  );
}
