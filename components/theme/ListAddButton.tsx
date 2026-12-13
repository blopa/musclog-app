import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker } from '@/components/skin/Sticker';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { getButtonMetrics } from '@/components/theme/buttonMetrics';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type ListAddButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
};

export function ListAddButton(props: ListAddButtonProps) {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return <PlatedListAddButton {...props} />;
  }

  return <FlatListAddButton {...props} />;
}

function PlatedListAddButton({
  label,
  onPress,
  disabled = false,
  testID,
  accessibilityLabel,
}: ListAddButtonProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const press = usePressTravel();
  const metrics = getButtonMetrics(theme).md;
  const ink = disabled ? theme.colors.text.primary30 : skin.tones.dark.ink;

  return (
    <Pressable
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      className="w-full"
    >
      <SkinSurface
        tone="dark"
        plate="sm"
        plateTone={disabled ? undefined : 'yellow'}
        tier="rect"
        radius={metrics.borderRadius}
        press={press.progress}
        faceStyle={{
          alignItems: 'center',
          flexDirection: 'row',
          gap: theme.spacing.gap.sm,
          justifyContent: 'center',
          minHeight: metrics.minHeight,
          paddingHorizontal: metrics.paddingHorizontal,
          paddingVertical: metrics.paddingVertical,
        }}
      >
        {disabled ? (
          <Plus size={metrics.iconSize} color={ink} />
        ) : (
          <Sticker tone="primary" size={theme.iconSize.lg} tilt={-6}>
            {(plusInk) => <Plus size={theme.iconSize.sm} color={plusInk} strokeWidth={3.5} />}
          </Sticker>
        )}
        <Text
          maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
          className="shrink text-center font-semibold"
          style={{ color: ink, fontSize: metrics.fontSize }}
        >
          {label}
        </Text>
      </SkinSurface>
    </Pressable>
  );
}

function FlatListAddButton({
  label,
  onPress,
  disabled = false,
  testID,
  accessibilityLabel,
}: ListAddButtonProps) {
  const theme = useTheme();
  const metrics = getButtonMetrics(theme).md;
  const ink = disabled ? theme.colors.text.primary30 : theme.colors.text.secondary;
  const [pressed, setPressed] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      className="w-full flex-row items-center justify-center"
      style={{
        minHeight: metrics.minHeight,
        gap: metrics.gap,
        paddingVertical: metrics.paddingVertical,
        paddingHorizontal: metrics.paddingHorizontal,
        borderRadius: metrics.borderRadius,
        borderWidth: theme.borderWidth.medium,
        borderStyle: 'dashed',
        borderColor: theme.colors.text.tertiary,
        backgroundColor: pressed ? theme.colors.background.ink5 : 'transparent',
      }}
    >
      <Plus size={metrics.iconSize} color={ink} />
      <Text
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        className="shrink text-center"
        style={{
          color: ink,
          fontSize: metrics.fontSize,
          fontWeight: metrics.fontWeight,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
