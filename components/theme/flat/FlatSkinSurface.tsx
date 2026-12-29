import type { SkinSurfaceProps } from 'platework/src/skin/SkinSurface';
import { View } from 'react-native';

export function FlatSkinSurface({
  className,
  faceClassName,
  style,
  faceStyle,
  testID,
  children,
}: SkinSurfaceProps) {
  return (
    <View className={className} style={style} testID={testID}>
      <View className={faceClassName} style={faceStyle}>
        {children}
      </View>
    </View>
  );
}
