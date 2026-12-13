import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { Handedness } from '@/database/models/User';

export function SessionVoiceRow({
  handedness,
  voice,
  children,
}: {
  handedness?: Handedness;
  voice: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View
      testID="session-voice-row"
      className={children ? 'items-center gap-2' : 'justify-end'}
      style={{ flexDirection: handedness === 'left' ? 'row-reverse' : 'row' }}
    >
      {children ? <View className="min-w-0 flex-1 gap-2">{children}</View> : null}
      {voice}
    </View>
  );
}
