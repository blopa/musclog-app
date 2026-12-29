import { AlertCircle } from 'lucide-react-native';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { DECORATIVE_SVG_PROPS } from 'platework/src/utils/decorativeSvgProps';
import { useState } from 'react';
import { PanResponder, Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import type { SnackbarOptions } from '@/utils/snackbarService';
import type { SnackbarKind } from '@/utils/snackbarTiming';

export type SnackbarType = {
  id: number;
  type: SnackbarKind;
  message: string;
  action?: string;
} & Pick<
  SnackbarOptions,
  'subtitle' | 'onAction' | 'secondaryAction' | 'onSecondaryAction' | 'onPress'
>;

type SnackbarProps = {
  snackbar: SnackbarType;
  onDismiss: (id: number) => void;
};

const SWIPE_DISMISS_DISTANCE = 100;
const SWIPE_FADE_DISTANCE = 200;
const SWIPE_EXIT_OFFSET = 400;
const SWIPE_BACK_SPRING = { damping: 22, mass: 1, stiffness: 230 };

export function Snackbar(props: SnackbarProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? <SnackbarContent {...props} plated /> : <SnackbarContent {...props} />;
}

function SnackbarContent({
  snackbar,
  onDismiss,
  plated = false,
}: SnackbarProps & { plated?: boolean }) {
  const theme = useTheme();
  const tone = isPlated(theme.skin) ? theme.skin.tones.yellow : null;
  const colors = tone
    ? { surface: tone.fill, text: tone.ink, textSecondary: tone.ink, action: tone.ink }
    : theme.colors.snackbar;
  const offsetX = useSharedValue(0);
  const swipeStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, Math.abs(offsetX.get()) / SWIPE_FADE_DISTANCE),
    transform: [{ translateX: offsetX.get() }],
  }));
  const [panResponder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dx) > 5,
      onPanResponderMove: (_, gestureState) => {
        offsetX.set(gestureState.dx);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (Math.abs(gestureState.dx) <= SWIPE_DISMISS_DISTANCE) {
          offsetX.set(withSpring(0, SWIPE_BACK_SPRING));
          return;
        }

        const { id } = snackbar;
        offsetX.set(
          withTiming(Math.sign(gestureState.dx) * SWIPE_EXIT_OFFSET, { duration: 200 }, () => {
            scheduleOnRN(onDismiss, id);
          })
        );
      },
    })
  );

  const isError = snackbar.type === 'error';

  const handleActionPress = (callback?: () => void) => {
    callback?.();
    onDismiss(snackbar.id);
  };

  const content = (
    <View
      role={isError ? 'alert' : 'status'}
      className={
        plated
          ? 'min-h-12 flex-row items-center gap-3 py-1.5 pl-4 pr-2'
          : 'mx-4 mb-3 min-h-12 flex-row items-center gap-3 rounded-card py-1.5 pl-4 pr-2'
      }
      style={plated ? undefined : { backgroundColor: colors.surface }}
    >
      {isError ? (
        <AlertCircle size={theme.iconSize.md} color={colors.text} {...DECORATIVE_SVG_PROPS} />
      ) : null}

      <Pressable
        className="min-w-0 flex-1 py-2"
        accessibilityRole={snackbar.onPress ? 'button' : undefined}
        disabled={!snackbar.onPress}
        onPress={() => handleActionPress(snackbar.onPress)}
      >
        <Text className="text-sm font-medium" style={{ color: colors.text }}>
          {snackbar.message}
        </Text>
        {snackbar.subtitle ? (
          <Text className="mt-0.5 text-sm" style={{ color: colors.textSecondary }}>
            {snackbar.subtitle}
          </Text>
        ) : null}
      </Pressable>

      {snackbar.secondaryAction || snackbar.action ? (
        <View className="flex-shrink-0 flex-row flex-wrap items-center justify-end">
          {snackbar.secondaryAction ? (
            <SnackbarAction
              label={snackbar.secondaryAction}
              color={colors.textSecondary}
              onPress={() => handleActionPress(snackbar.onSecondaryAction)}
            />
          ) : null}
          {snackbar.action ? (
            <SnackbarAction
              label={snackbar.action}
              color={colors.action}
              underlined={plated}
              onPress={() => handleActionPress(snackbar.onAction)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <Animated.View {...panResponder.panHandlers} style={swipeStyle}>
      {plated ? (
        <SkinSurface
          tone="yellow"
          plate="sm"
          outline="regular"
          style={{ marginHorizontal: 16, marginBottom: 12 }}
        >
          {content}
        </SkinSurface>
      ) : (
        content
      )}
    </Animated.View>
  );
}

function SnackbarAction({
  label,
  color,
  onPress,
  underlined = false,
}: {
  label: string;
  color: string;
  underlined?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-11 justify-center rounded-control px-3"
    >
      <Text
        className="text-sm font-semibold"
        style={{ color, textDecorationLine: underlined ? 'underline' : undefined }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
