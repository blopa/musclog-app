import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';

import { LoggyCameoBackground } from '@/components/LoggyCameoBackground';
import { LoggyPose, type LoggyPoseName, useLoggyVisible } from '@/components/LoggyPose';

const CAMEO_VISIBLE_MS = 3200;
const CENTER_FROM_TOP = '40%';

type Props = {
  pose?: LoggyPoseName;
  height?: number;
};

export function LoggyCameo({ pose = 'celebrating', height = 200 }: Props) {
  const showLoggy = useLoggyVisible();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!showLoggy) {
      return;
    }

    const timer = setTimeout(() => setVisible(false), CAMEO_VISIBLE_MS);

    return () => clearTimeout(timer);
  }, [showLoggy]);

  if (!showLoggy) {
    return null;
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {visible ? (
        <Animated.View
          entering={ZoomIn.duration(300)}
          exiting={FadeOut.duration(260)}
          // A style, not a class: NativeWind does not reach reanimated's Animated.View.
          style={{
            alignSelf: 'center',
            marginTop: -height / 2,
            position: 'absolute',
            top: CENTER_FROM_TOP,
          }}
        >
          <View
            style={{
              position: 'absolute',
              width: height * 1.35,
              height: height * 1.35,
              left: '50%',
              top: '50%',
              marginLeft: (-height * 1.35) / 2,
              marginTop: (-height * 1.35) / 2,
            }}
          >
            <LoggyCameoBackground size={height * 1.35} />
          </View>
          <LoggyPose pose={pose} height={height} />
        </Animated.View>
      ) : null}
    </View>
  );
}
