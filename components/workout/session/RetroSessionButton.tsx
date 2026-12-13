import type { LucideIcon } from 'lucide-react-native';
import { Pressable, Text, View, type ViewStyle } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker } from '@/components/skin/Sticker';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { Button } from '@/components/theme/Button';
import {
  BUTTON_WIDTH_CLASSES,
  type ButtonSize,
  getButtonMetrics,
} from '@/components/theme/buttonMetrics';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

type RetroSessionButtonProps = {
  label: string;
  icon?: LucideIcon;
  tone: Exclude<ToneName, 'dark'>;
  stickerTone: Exclude<ToneName, 'dark'>;
  size?: ButtonSize;
  width?: keyof typeof BUTTON_WIDTH_CLASSES;
  disabled?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
  testID?: string;
  accessibilityLabel?: string;
};

function PlatedSessionButton({
  label,
  icon: Icon,
  tone,
  stickerTone,
  size = 'lg',
  width = 'full',
  disabled = false,
  onPress,
  style,
  testID,
  accessibilityLabel,
}: RetroSessionButtonProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const displayFont = useDisplayFont();
  const press = usePressTravel();
  const metrics = getButtonMetrics(theme)[size];
  const surfaceTone: ToneName = disabled ? 'dark' : tone;
  const ink = disabled ? theme.colors.text.primary30 : skin.tones[tone].ink;
  const stickerSize = theme.iconSize.lg;
  const spacerWidth = disabled ? metrics.iconSize : stickerSize + skin.plateOffset.sm;
  const showBalanceSpacer = Boolean(Icon) && width !== 'auto';

  let iconChild = null;
  if (Icon) {
    iconChild = (
      <View className="shrink-0 items-center justify-center">
        {disabled ? (
          <Icon size={metrics.iconSize} color={ink} />
        ) : (
          <Sticker tone={stickerTone} size={stickerSize} tilt={-6}>
            {(stickerInk) => (
              <Icon size={theme.iconSize.sm} color={stickerInk} strokeWidth={2.75} />
            )}
          </Sticker>
        )}
      </View>
    );
  }

  const face = (
    <SkinSurface
      tone={surfaceTone}
      plate={disabled ? 'none' : 'md'}
      tier="slab"
      seed={label}
      cutScale={0.5}
      radius={metrics.borderRadius}
      press={press.progress}
      style={{ flexGrow: 1, ...(disabled ? { opacity: theme.colors.opacity.strong } : {}) }}
      faceStyle={{
        alignItems: 'center',
        flexDirection: 'row',
        gap: Icon ? metrics.gap : 0,
        justifyContent: 'center',
        minHeight: metrics.minHeight,
        paddingHorizontal: metrics.paddingHorizontal,
        paddingVertical: metrics.paddingVertical,
        ...(width === 'auto' ? null : { width: '100%' }),
      }}
    >
      {iconChild}
      <View
        style={{
          ...(showBalanceSpacer ? { flex: 1 } : null),
          alignItems: 'center',
          flexShrink: 1,
          maxWidth: '100%',
          minWidth: 0,
        }}
      >
        <Text
          style={[
            displayFont,
            {
              color: ink,
              flexShrink: 1,
              fontSize: metrics.fontSize,
              fontWeight: theme.typography.fontWeight.bold,
              textAlign: 'center',
            },
          ]}
          maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          {label}
        </Text>
      </View>
      {showBalanceSpacer ? <View style={{ width: spacerWidth, flexShrink: 0 }} /> : null}
    </SkinSurface>
  );

  const containerStyle: ViewStyle = {
    alignSelf: 'flex-start',
    ...(width === 'auto' ? { flexShrink: 0 } : null),
    ...style,
  };

  if (disabled) {
    return (
      <View
        className={BUTTON_WIDTH_CLASSES[width]}
        style={containerStyle}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: true }}
        testID={testID}
      >
        {face}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      className={BUTTON_WIDTH_CLASSES[width]}
      style={containerStyle}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      {face}
    </Pressable>
  );
}

export function RetroSessionButton(props: RetroSessionButtonProps) {
  const { skin } = useTheme();

  if (isPlated(skin)) {
    return <PlatedSessionButton {...props} />;
  }

  const { label, icon, size = 'lg', width = 'full', disabled, onPress, style, testID } = props;

  return (
    <Button
      label={label}
      icon={icon}
      variant="outline"
      size={size}
      width={width}
      disabled={disabled}
      onPress={onPress}
      style={style}
      testID={testID}
      accessibilityLabel={props.accessibilityLabel}
    />
  );
}
