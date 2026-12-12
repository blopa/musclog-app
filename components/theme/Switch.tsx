import { Check } from 'lucide-react-native';
import { Pressable, Switch as NativeSwitch, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

export const FLAT_SWITCH_WIDTH = 52;
export const PLATED_TRACK_WIDTH = 58;

const TRACK_HEIGHT = 32;
const THUMB_SIZE = 22;
const THUMB_INSET = 3;
const THUMB_TRAVEL_MS = 90;

type SwitchProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
  testID?: string;
};

function PlatedSwitch({
  value,
  onValueChange,
  accessibilityLabel,
  disabled = false,
  testID,
}: SwitchProps) {
  const theme = useTheme();
  const { skin, colors } = theme;
  const outline = skin.outline.strong;
  const inner = PLATED_TRACK_WIDTH - outline * 2;
  const travel = inner - THUMB_SIZE - THUMB_INSET * 2;
  const plate = skin.plateOffset.sm;
  const tones = skin.tones;
  const trackOutline = value ? tones?.primary.outline : tones?.dark.outline;
  const thumbFill = value ? tones?.yellow.fill : tones?.dark.inkSoft;
  const thumbOutline = value ? tones?.yellow.outline : tones?.dark.outline;
  const thumbStyle = useAnimatedStyle(
    () => ({
      transform: [{ translateX: withTiming(value ? travel : 0, { duration: THUMB_TRAVEL_MS }) }],
    }),
    [value, travel]
  );

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      aria-checked={value}
      aria-disabled={disabled}
      disabled={disabled}
      hitSlop={8}
      onPress={() => onValueChange(!value)}
      testID={testID}
      style={{ width: PLATED_TRACK_WIDTH + plate, height: TRACK_HEIGHT + plate }}
    >
      <View
        style={{
          position: 'absolute',
          left: plate,
          top: plate,
          width: PLATED_TRACK_WIDTH,
          height: TRACK_HEIGHT,
          borderRadius: theme.borderRadius.inner,
          backgroundColor: tones?.dark.plate ?? colors.accent.primary,
        }}
      />
      <View
        style={{
          width: PLATED_TRACK_WIDTH,
          height: TRACK_HEIGHT,
          borderRadius: theme.borderRadius.inner,
          borderWidth: outline,
          borderColor: trackOutline ?? skin.outlineColor,
          backgroundColor: value
            ? (tones?.primary.fill ?? colors.accent.primary)
            : colors.background.primary,
          justifyContent: 'center',
        }}
      >
        <Animated.View
          style={[
            {
              marginLeft: THUMB_INSET,
              width: THUMB_SIZE,
              height: THUMB_SIZE,
              borderRadius: theme.borderRadius.tag,
              borderWidth: skin.outline.regular,
              borderColor: thumbOutline ?? skin.outlineColor,
              backgroundColor: thumbFill ?? colors.background.alwaysWhite,
              alignItems: 'center',
              justifyContent: 'center',
            },
            thumbStyle,
          ]}
        >
          {value ? (
            <Check size={14} color={tones?.yellow.ink ?? skin.outlineColor} strokeWidth={4} />
          ) : null}
        </Animated.View>
      </View>
    </Pressable>
  );
}

export function Switch(props: SwitchProps) {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return <PlatedSwitch {...props} />;
  }

  return (
    <NativeSwitch
      accessibilityLabel={props.accessibilityLabel}
      disabled={props.disabled}
      value={props.value}
      onValueChange={props.onValueChange}
      testID={props.testID}
      trackColor={{
        false: theme.colors.background.hairline,
        true: theme.colors.accent.primary,
      }}
      thumbColor={theme.colors.background.alwaysWhite}
    />
  );
}
