import { AlertCircle } from 'lucide-react-native';
import { useState } from 'react';
import { PanResponder, Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { useTheme } from '@/hooks/useTheme';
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

export function Snackbar({ snackbar, onDismiss }: SnackbarProps) {
  const theme = useTheme();
  const colors = theme.colors.snackbar;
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

  return (
    <Animated.View {...panResponder.panHandlers} style={swipeStyle}>
      <View
        role={isError ? 'alert' : 'status'}
        className="mx-4 mb-3 min-h-12 flex-row items-center gap-3 rounded-card py-1.5 pl-4 pr-2"
        style={{ backgroundColor: colors.surface }}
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
                onPress={() => handleActionPress(snackbar.onAction)}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

function SnackbarAction({
  label,
  color,
  onPress,
}: {
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-11 justify-center rounded-control px-3"
    >
      <Text className="text-sm font-semibold" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}
