import { useRouter } from 'expo-router';

import { useWhatsNewAutoFlow } from '@/hooks/useWhatsNewAutoFlow';

import { WhatsNewModal } from './WhatsNewModal';

export function WhatsNewAutoPrompt() {
  const router = useRouter();
  const { flow, visible, dismiss } = useWhatsNewAutoFlow();
  return flow ? (
    <WhatsNewModal
      visible={visible}
      flow={flow}
      onDismiss={dismiss}
      onNavigate={(route) => router.navigate(route)}
    />
  ) : null;
}
