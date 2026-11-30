import type { LucideIcon } from 'lucide-react-native';
import { useWindowDimensions, View } from 'react-native';

import { LoggyPose, useLoggyVisible } from '@/components/LoggyPose';
import type { WhatsNewPoseName } from '@/utils/whatsNew/catalog';

import { WhatsNewIconBadge } from './WhatsNewIconBadge';

const LOGGY_HEIGHT_SHARE = 0.22;
const LOGGY_MIN_HEIGHT = 120;
const LOGGY_MAX_HEIGHT = 190;

export function WhatsNewPicture({
  icon,
  pose,
}: {
  icon?: LucideIcon | null;
  pose?: WhatsNewPoseName;
}) {
  const loggyVisible = useLoggyVisible();
  const { height: windowHeight } = useWindowDimensions();
  const height = Math.round(
    Math.min(LOGGY_MAX_HEIGHT, Math.max(LOGGY_MIN_HEIGHT, windowHeight * LOGGY_HEIGHT_SHARE))
  );

  if (pose && loggyVisible) {
    return (
      <View className="items-center">
        <LoggyPose pose={pose} height={height} />
      </View>
    );
  }

  return icon ? <WhatsNewIconBadge icon={icon} /> : null;
}
