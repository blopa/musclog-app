import { useRouter } from 'expo-router';
import { Megaphone } from 'lucide-react-native';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { WhatsNewModal } from '@/components/whatsNew/WhatsNewModal';
import { useAppLock } from '@/context/AppLockContext';
import { whatsNewReleases } from '@/data/whatsNew/releases';
import { useTheme } from '@/hooks/useTheme';
import { getAppVersion } from '@/utils/appVersion';
import { inBackground } from '@/utils/inBackground';
import { loadWhatsNewContext } from '@/utils/whatsNew/context';
import { selectReplayFlow, type WhatsNewFlow } from '@/utils/whatsNew/flow';

export function WhatsNewCard() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const isNutritionLocked = useAppLock().isLocked('nutrition');
  const [visible, setVisible] = useState(false);
  const [flow, setFlow] = useState<WhatsNewFlow | null>(null);

  const replay = async () => {
    const context = await loadWhatsNewContext({ isNutritionLocked });
    setFlow(
      selectReplayFlow({ releases: whatsNewReleases, currentVersion: getAppVersion(), context })
    );
    setVisible(true);
  };

  return (
    <>
      <SettingsCard
        icon={<Megaphone size={theme.iconSize['2xl']} color={theme.colors.accent.primary} />}
        title={t('whatsNew.settingsCard.title')}
        subtitle={t('whatsNew.settingsCard.subtitle')}
        onPress={() => inBackground(replay(), 'WhatsNewCard.replay')}
      />
      {flow ? (
        <WhatsNewModal
          visible={visible}
          flow={flow}
          onDismiss={() => setVisible(false)}
          onNavigate={(route) => router.navigate(route)}
        />
      ) : null}
    </>
  );
}
