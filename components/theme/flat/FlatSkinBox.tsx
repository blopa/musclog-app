import type { SkinBoxProps, SkinPressableProps } from 'platework/src/skin/SkinBox';
import { Pressable, TouchableOpacity, type TouchableOpacityProps, View } from 'react-native';

export function FlatSkinBox({
  tone: _tone,
  nested: _nested,
  className,
  style,
  children,
  testID,
  ...rest
}: SkinBoxProps) {
  return (
    <View {...rest} className={className} style={style} testID={testID}>
      {children}
    </View>
  );
}

export function FlatSkinPressable({
  as,
  activeOpacity,
  tone: _tone,
  nested: _nested,
  className,
  platedClassName: _platedClassName,
  style,
  children,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: SkinPressableProps) {
  if (as === 'touchable') {
    return (
      <TouchableOpacity
        {...(rest as TouchableOpacityProps)}
        activeOpacity={activeOpacity}
        className={className}
        style={style}
        disabled={disabled ?? undefined}
        onPressIn={onPressIn ?? undefined}
        onPressOut={onPressOut ?? undefined}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <Pressable
      {...rest}
      className={className}
      style={style}
      disabled={disabled}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
    >
      {children}
    </Pressable>
  );
}
