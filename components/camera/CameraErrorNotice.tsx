import { Text } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';

export function CameraErrorNotice({ message }: { message: string }) {
  return (
    <SkinBox tone="error" nested className="rounded-control bg-tint-error p-3">
      <Text
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        className="text-sm text-status-error"
      >
        {message}
      </Text>
    </SkinBox>
  );
}
