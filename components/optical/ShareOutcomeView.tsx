import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { isPlated } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

import { LoggyPose, type LoggyPoseName } from '@/components/LoggyPose';
import { useTheme } from '@/hooks/useTheme';

const LOGGY_HEIGHT = { min: 130, max: 220, windowShare: 0.24 };

type ShareOutcomeViewProps = {
  children?: ReactNode;
  message: string;
  pose: LoggyPoseName;
  title: string;
};

export function ShareOutcomeView({ children, message, pose, title }: ShareOutcomeViewProps) {
  const { skin } = useTheme();
  const displayFont = useDisplayFont();
  const { height } = useWindowDimensions();
  const loggyHeight = Math.min(
    LOGGY_HEIGHT.max,
    Math.max(LOGGY_HEIGHT.min, height * LOGGY_HEIGHT.windowShare)
  );

  return (
    <View className="items-center gap-4">
      <LoggyPose height={loggyHeight} pose={pose} />
      <View className="items-center gap-1">
        <Text
          accessibilityRole="header"
          className={`text-center text-3xl text-text-primary ${isPlated(skin) ? '' : 'font-bold'}`}
          style={displayFont}
        >
          {title}
        </Text>
        <Text className="text-center text-base text-text-secondary">{message}</Text>
      </View>
      {children}
    </View>
  );
}
