import type { LucideIcon } from 'lucide-react-native';
import {
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';
import { isPlated } from '@/utils/skin';

const KEEP_TOUCH = { top: 4000, bottom: 4000, left: 4000, right: 4000 };

/**
 * react-native-web reports press-in 50 ms late and not at all for a shorter click, which would lose
 * the tap that sends a locked recording. Native Pressable reports it at once and ignores this.
 */
const WEB_PRESS_AT_ONCE = Platform.OS === 'web' ? { delayPressIn: 0 } : null;

export const centerButtonDiameter = (screenWidth: number) =>
  screenWidth < 350 ? screenWidth * 0.2 : 80;

type CenterNavButtonProps = {
  icon: LucideIcon;
  accessibilityLabel: string;
  accessibilityHint?: string;
  /** Looks and reads as disabled, yet still takes a tap: it opens what is needed to enable it. */
  unavailable?: boolean;
  active: boolean;
  onPress?: () => void;
  onPressIn?: (event: GestureResponderEvent) => void;
  onPressOut?: (event: GestureResponderEvent) => void;
  /**
   * The held finger's moves. Passing it makes the button keep the touch however far the finger
   * goes, instead of releasing once it leaves the button.
   */
  onPressMove?: (event: GestureResponderEvent) => void;
  offsetX?: number;
  offsetY?: number;
  /** What a screen reader offers in place of the swipes. */
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  /** On the web, a handler here keeps a long touch from opening the browser's context menu. */
  onLongPress?: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
};

function FlatCenterNavButton({
  icon: Icon,
  accessibilityLabel,
  accessibilityHint,
  unavailable = false,
  active,
  onPress,
  onPressIn,
  onPressOut,
  onPressMove,
  offsetX = 0,
  offsetY = 0,
  accessibilityActions,
  onAccessibilityAction,
  onLongPress,
  onLayout,
}: CenterNavButtonProps) {
  const theme = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const isSmallScreen = screenWidth < 350;
  const diameter = centerButtonDiameter(screenWidth);
  const followsFinger = onPressMove !== undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={unavailable ? { disabled: true } : undefined}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      // `select-none`: a held button must not select text on the web.
      className="z-10 select-none items-center justify-center gap-1"
      style={[
        isSmallScreen ? { width: '20%' } : { flex: 1 },
        // Without it a browser scrolls (or pulls to refresh) under a sliding finger.
        followsFinger && Platform.OS === 'web' ? ({ touchAction: 'none' } as object) : null,
      ]}
      pressRetentionOffset={followsFinger ? KEEP_TOUCH : undefined}
      cancelable={!followsFinger}
      onPressMove={onPressMove}
      {...(followsFinger ? WEB_PRESS_AT_ONCE : null)}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      onLayout={onLayout}
    >
      <View
        // React Native drops the rest of a touch whose target view is removed, and the icon is
        // replaced under a held finger, so the circle takes the touch instead of the icon.
        pointerEvents="box-only"
        className="items-center justify-center rounded-full"
        style={[
          {
            width: diameter,
            height: diameter,
            transform: [{ translateX: offsetX }, { translateY: offsetY }],
            backgroundColor: active
              ? theme.colors.accent.primary
              : addOpacityToHex(theme.colors.accent.primary, unavailable ? 0.35 : 0.8),
          },
        ]}
      >
        <Icon
          size={isSmallScreen ? theme.iconSize.md : theme.iconSize.xl}
          color={theme.colors.background.card}
          strokeWidth={theme.strokeWidth.medium}
        />
      </View>
    </Pressable>
  );
}

export function CenterNavButton(props: CenterNavButtonProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? <SkinCenterNavButton {...props} /> : <FlatCenterNavButton {...props} />;
}

function SkinCenterNavButton({
  icon: Icon,
  accessibilityLabel,
  accessibilityHint,
  unavailable = false,
  active,
  onPress,
  onPressIn,
  onPressOut,
  onPressMove,
  offsetX = 0,
  offsetY = 0,
  accessibilityActions,
  onAccessibilityAction,
  onLongPress,
  onLayout,
}: CenterNavButtonProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const { width } = useWindowDimensions();
  const diameter = centerButtonDiameter(width);
  const followsFinger = onPressMove !== undefined;
  const travel = usePressTravel();
  const tone = active ? 'pink' : 'yellow';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={unavailable ? { disabled: true } : undefined}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      className="z-10 select-none items-center justify-center gap-1"
      style={[
        width < 350 ? { width: '20%' } : { flex: 1 },
        followsFinger && Platform.OS === 'web' ? ({ touchAction: 'none' } as object) : null,
      ]}
      pressRetentionOffset={followsFinger ? KEEP_TOUCH : undefined}
      cancelable={!followsFinger}
      onPressMove={onPressMove}
      {...(followsFinger ? WEB_PRESS_AT_ONCE : null)}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={(event) => {
        travel.onPressIn();
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        travel.onPressOut();
        onPressOut?.(event);
      }}
      onLayout={onLayout}
    >
      <View
        pointerEvents="box-only"
        style={{ transform: [{ translateX: offsetX }, { translateY: offsetY }] }}
      >
        <SkinSurface
          tone={tone}
          plate="md"
          outline="strong"
          radius={diameter / 2}
          press={travel.progress}
          style={{ width: diameter, height: diameter }}
          faceStyle={{
            alignItems: 'center',
            justifyContent: 'center',
            opacity: unavailable ? 0.6 : 1,
          }}
        >
          <Icon
            size={width < 350 ? theme.iconSize.md : theme.iconSize.xl}
            color={skin.tones[tone].ink}
            strokeWidth={theme.strokeWidth.medium}
          />
        </SkinSurface>
      </View>
    </Pressable>
  );
}
