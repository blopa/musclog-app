import { type StyleProp, Text, type TextStyle, View, type ViewStyle } from 'react-native';

import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { type SkinBoxTone } from '@/utils/skinBox';

type SkinTagProps = {
  label: string;
  tone: SkinBoxTone;
  displayFontOnPlated?: boolean;
  className?: string;
  textClassName?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  flatClassName?: string;
  flatStyle?: StyleProp<ViewStyle>;
  flatTextStyle?: StyleProp<TextStyle>;
};

export function SkinTag({
  label,
  tone,
  displayFontOnPlated = true,
  className = 'rounded-tag px-2 py-1',
  textClassName = 'text-xs font-semibold',
  style,
  textStyle,
  flatClassName,
  flatStyle,
  flatTextStyle,
}: SkinTagProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const skinInk = useSkinInk(tone);

  if (isPlated(theme.skin)) {
    return (
      <SkinBox tone={tone} className={className} style={style}>
        <Text
          className={textClassName}
          style={[
            skinInk ? { color: skinInk } : undefined,
            textStyle,
            displayFontOnPlated ? displayFont : undefined,
          ]}
        >
          {label}
        </Text>
      </SkinBox>
    );
  }

  return (
    <View className={flatClassName ?? className} style={[style, flatStyle]}>
      <Text className={textClassName} style={[textStyle, flatTextStyle]}>
        {label}
      </Text>
    </View>
  );
}
