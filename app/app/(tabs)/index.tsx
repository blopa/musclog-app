import { ScrollView, View } from 'react-native';

import ConfettiOverlay from '@/components/ConfettiOverlay';
import { BothHome } from '@/components/home/BothHome';
import { NutritionHome } from '@/components/home/NutritionHome';
import { useHomeShell } from '@/components/home/useHomeShell';
import { WorkoutsHome } from '@/components/home/WorkoutsHome';
import { MasterLayout } from '@/components/MasterLayout';
import { WhatsNewAutoPrompt } from '@/components/whatsNew/WhatsNewAutoPrompt';
import { useSettings } from '@/hooks/useSettings';

export default function HomeScreen() {
  const { trackingFocus } = useSettings();
  const shell = useHomeShell(trackingFocus);

  let body;
  if (trackingFocus === 'workout') {
    body = <WorkoutsHome {...shell.bodyProps} />;
  } else if (trackingFocus === 'nutrition') {
    body = <NutritionHome {...shell.bodyProps} />;
  } else {
    body = <BothHome {...shell.bodyProps} />;
  }

  return (
    <MasterLayout>
      <WhatsNewAutoPrompt suppressed={shell.widgetCameraLaunch} />
      {shell.showConfetti ? <ConfettiOverlay /> : null}
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {shell.header}
        {body}
        <View className="h-24" />
      </ScrollView>
      {shell.modals}
    </MasterLayout>
  );
}
