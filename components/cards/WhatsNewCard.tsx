import { useRouter } from 'expo-router';
import { Megaphone } from 'lucide-react-native';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useHasCamera } from '@/components/CameraView';
import { useMenstrualCycleContext } from '@/components/MenstrualCycleContext';
import { WhatsNewModal } from '@/components/whatsNew/WhatsNewModal';
import { whatsNewReleases } from '@/data/whatsNew/releases';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useOnDeviceStatus } from '@/hooks/useOnDeviceStatus';
import { useSettings } from '@/hooks/useSettings';
import { useTextReader } from '@/hooks/useTextReader';
import { useTheme } from '@/hooks/useTheme';
import { getAppVersion } from '@/utils/appVersion';
import { hasLocalAiOption } from '@/utils/onDeviceStatus';
import { buildWhatsNewContext } from '@/utils/whatsNew/buildContext';
import { selectReplayFlow } from '@/utils/whatsNew/flow';

export function WhatsNewCard() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const { isActive: cycleTracking } = useMenstrualCycleContext();
  const { trackingFocus, isAiConfigured } = useSettings();
  const hasCamera = useHasCamera();
  const { canReadText } = useTextReader();
  const hidesIntake = useHidesIntake();
  const onDeviceStatus = useOnDeviceStatus({ refresh: true });
  const onDeviceAiPossible = hasLocalAiOption(onDeviceStatus);
  const flow = useMemo(
    () =>
      selectReplayFlow({
        releases: whatsNewReleases,
        currentVersion: getAppVersion(),
        context: buildWhatsNewContext({
          cycleTracking,
          onDeviceAiPossible,
          trackingFocus,
          hidesIntake,
          hasAi: isAiConfigured,
          canReadText,
          hasCamera,
        }),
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
