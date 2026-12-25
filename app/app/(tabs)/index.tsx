import { ScrollView, View } from 'react-native';

import ConfettiOverlay from '@/components/ConfettiOverlay';
import { HomeBody } from '@/components/home/HomeBody';
import { HomeHeader } from '@/components/home/HomeHeader';
import { HomeModals } from '@/components/home/HomeModals';
import { useHomeShell } from '@/components/home/useHomeShell';
import { usePreloadTabs } from '@/components/navigation/TabKeepAlive';
import { ScreenLayout } from '@/components/ScreenLayout';
import { WhatsNewAutoPrompt } from '@/components/whatsNew/WhatsNewAutoPrompt';

export default function HomeScreen() {
  const shell = useHomeShell();
  usePreloadTabs();

  return (
    <ScreenLayout>
      <WhatsNewAutoPrompt suppressed={shell.widgetCameraLaunch} />
      {shell.showConfetti ? <ConfettiOverlay /> : null}
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <HomeHeader today={shell.today} />
        <HomeBody {...shell.bodyProps} />
        <View className="h-24" />
      </ScrollView>
      <HomeModals controller={shell.modals} />
    </ScreenLayout>
  );
}
