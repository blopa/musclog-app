import { type DialogSurfaceProps, stopPress } from 'platework/src/components/DialogSurface';
import { Pressable, View } from 'react-native';

export function FlatDialogSurface({
  maxWidth,
  maxHeight,
  flatClassName = '',
  flatStyle,
  swallowsPress = false,
  children,
}: DialogSurfaceProps) {
  const className = `w-full overflow-hidden border border-border-dark ${flatClassName}`;
  const style = [{ maxWidth, maxHeight }, flatStyle];

  return swallowsPress ? (
    <Pressable className={className} style={style} onPress={stopPress}>
      {children}
    </Pressable>
  ) : (
    <View className={className} style={style}>
      {children}
    </View>
  );
}
