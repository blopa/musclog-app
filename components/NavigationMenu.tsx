import { useIsFocused, usePathname, useRouter } from 'expo-router';
import { Home } from 'lucide-react-native';
import { memo, type ReactNode, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, Pressable, Text, View } from 'react-native';
import { useSafeAreaFrame } from 'react-native-safe-area-context';

import { useCoach } from '@/components/CoachContext';
import { CoachUnreadBadgeIcon } from '@/components/CoachUnreadBadgeIcon';
import { CenterNavControl } from '@/components/navigation/CenterNavControl';
import { HOME_ROUTE, isHomePath, NAV_DESTINATIONS } from '@/components/navigation/navDestinations';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import type { NavItemKey } from '@/constants/settings';
import { useSmartCamera } from '@/context/SmartCameraContext';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useNavCenterAction } from '@/hooks/useNavCenterAction';
import { isNavItemAvailable, useNavigationItems } from '@/hooks/useNavigationItems';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { usePressRipple } from '@/hooks/usePressRipple';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useWeeklyReviewStatus } from '@/hooks/useWeeklyReviewStatus';
import { openSpeechSetup } from '@/services/speech/speechSetupPrompt';
import { newBottomBarId, showBottomBar } from '@/utils/bottomBarInset';
import { selectionHaptic } from '@/utils/feedbackHaptics';
import { fitLabelFontSize, insetWidth, WORD_GLYPH_RATIO } from '@/utils/fitText';
import { isPlated } from '@/utils/skin';
import { canSwitchCenterAction } from '@/utils/voiceInput';

const ACTIVE_CHIP_MIN_WIDTH = 62;
const PLATED_CHIP_PADDING = 1;
const PLATED_LABEL_SIZE = 12;
const PLATED_LABEL_MIN_SIZE = 9;

type NavigationMenuProps = {
  visible?: boolean;
  onCoachPress?: () => void;
  onCameraPress?: () => void;
  frameHeight?: number;
};

type NavSlotButtonProps = {
  icon: ReactNode;
  label: string;
  active: boolean;
  onPress: () => void;
  onPressIn?: () => void;
  badge?: boolean;
  accessibilityLabel?: string;
};

function FlatNavSlotButton({
  icon,
  label,
  active,
  onPress,
  onPressIn,
  badge,
  accessibilityLabel,
}: NavSlotButtonProps) {
  const ripple = usePressRipple('neutral', { delayed: false });

  return (
    <Pressable
      {...ripple}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      className="min-w-0 flex-1 items-center justify-center gap-1 overflow-hidden rounded-control active:opacity-70"
      onPress={onPress}
      onPressIn={onPressIn}
    >
      <View
        className={`h-8 w-14 items-center justify-center rounded-control ${active ? 'bg-bg-card' : ''}`}
      >
        {icon}
        {badge ? (
          <View
            className="absolute right-2 top-1 h-2 w-2 rounded-full bg-accent-primary"
            accessible={false}
          />
        ) : null}
      </View>
      <Text
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        numberOfLines={1}
        className={`max-w-full text-center text-xs font-medium ${active ? 'text-text-accent' : 'text-text-tertiary'}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function PlatedNavSlotButton(props: NavSlotButtonProps) {
  const { colors } = useTheme();
  const skin = usePlatedSkin();
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const faceRoom = width === null ? null : width - skin.plateOffset.sm;
  const labelRoom = insetWidth(faceRoom, skin.outline.regular);
  const fontSize = fitLabelFontSize(props.label, labelRoom, {
    maxSize: PLATED_LABEL_SIZE,
    minSize: PLATED_LABEL_MIN_SIZE,
    fontScale: Math.min(fontScale, MAX_CHROME_FONT_SCALE),
    glyphWidthRatio: WORD_GLYPH_RATIO,
  });

  const content = (
    <>
      <View className="relative items-center justify-center">
        {props.icon}
        {props.badge ? (
          <View
            className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-accent-primary"
            style={{ borderWidth: skin.outline.regular, borderColor: skin.outlineColor }}
            accessible={false}
          />
        ) : null}
      </View>
      <Text
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        numberOfLines={1}
        className="max-w-full text-center text-xs font-medium"
        style={{ color: props.active ? skin.tones.primary.ink : colors.text.secondary, fontSize }}
      >
        {props.label}
      </Text>
    </>
  );
  const faceStyle = {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: PLATED_CHIP_PADDING,
    paddingVertical: 7,
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      accessibilityState={{ selected: props.active }}
      className="min-w-0 flex-1 items-center justify-center active:opacity-70"
      style={{ minHeight: 44 }}
      onLayout={onLayout}
      onPress={props.onPress}
      onPressIn={props.onPressIn}
    >
      {props.active ? (
        <SkinSurface
          tone="primary"
          plate="sm"
          outline="regular"
          style={{ maxWidth: '100%' }}
          faceStyle={[
            faceStyle,
            { minWidth: Math.min(ACTIVE_CHIP_MIN_WIDTH, faceRoom ?? ACTIVE_CHIP_MIN_WIDTH) },
          ]}
        >
          {content}
        </SkinSurface>
      ) : (
        <View
          style={{
            paddingRight: skin.plateOffset.sm,
            paddingBottom: skin.plateOffset.sm,
            maxWidth: '100%',
            borderWidth: skin.outline.regular,
            borderColor: colors.background.card,
            ...faceStyle,
            borderLeftWidth: 0,
            borderRightWidth: 0,
            paddingHorizontal: 0,
          }}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

function NavSlotButton(props: NavSlotButtonProps) {
  const { skin } = useTheme();
  const onPress = () => {
    selectionHaptic();
    props.onPress();
  };

  return isPlated(skin) ? (
    <PlatedNavSlotButton {...props} onPress={onPress} />
  ) : (
    <FlatNavSlotButton {...props} onPress={onPress} />
  );
}

type NavSlotConfig = {
  activePath?: string;
  alsoActiveFor?: string;
  prefetch?: boolean;
  navigateWhenActive?: boolean;
};

const NAV_SLOTS: Record<Exclude<NavItemKey, 'coach'>, NavSlotConfig> = {
  workouts: { activePath: '/app/workout' },
  food: { activePath: '/app/nutrition/' },
  profile: { alsoActiveFor: '/app/progress', prefetch: true, navigateWhenActive: true },
  cycle: {},
  settings: {},
  progress: {},
  notes: {},
  checkin: {},
};

export const NavigationMenu = memo(function NavigationMenu({
  visible = true,
  onCoachPress,
  onCameraPress,
  frameHeight,
}: NavigationMenuProps) {
  const theme = useTheme();
  const { skin } = theme;
  const plated = isPlated(skin);
  const activeColor = plated ? skin.tones.primary.ink : theme.colors.accent.primary;
  const inactiveColor = plated ? theme.colors.text.secondary : theme.colors.text.tertiary;
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const { rawSlots, isCycleActive } = useNavigationItems();
  const weeklyReview = useWeeklyReviewStatus();
  const { 1: navSlot1, 2: navSlot2, 3: navSlot3 } = rawSlots;
  const { resolved: centerAction, hasCamera, voiceReady } = useNavCenterAction();
  const { voiceAutoSendSeconds } = useSettings();
  const canSwitchCenter =
    centerAction !== null && canSwitchCenterAction(centerAction, { hasCamera, voiceReady });
  const { openCamera } = useSmartCamera();
  const { openCoach } = useCoach();
  const { height: safeAreaFrameHeight } = useSafeAreaFrame();
  const resolvedFrameHeight = frameHeight ?? safeAreaFrameHeight;
  const insets = useAppSafeAreaInsets();
  const isFocused = useIsFocused();
  const [barId] = useState(newBottomBarId);
  const [barHeight, setBarHeight] = useState(0);
  const handleBarLayout = useCallback((event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    if (height > 0) {
      setBarHeight(height);
    }
  }, []);

  useEffect(() => {
    if (!visible || !isFocused || barHeight === 0) {
      return;
    }

    return showBottomBar(barId, barHeight);
  }, [barId, barHeight, isFocused, visible]);

  const handleCameraPress = useCallback(
    () => (onCameraPress ? onCameraPress() : openCamera({ showBarcodeTextSearch: true })),
    [onCameraPress, openCamera]
  );

  // NavigationMenu wires this straight into `onPress`, so React Native would hand openCoach a
  // GestureResponderEvent as its options argument. Swallow it.
  const handleCoachPress = useCallback(
    () => (onCoachPress ? onCoachPress() : openCoach()),
    [onCoachPress, openCoach]
  );
  const openSetupFromMicrophone = useCallback(() => openSpeechSetup('microphone'), []);

  const isPathActive = useCallback(
    (path: string) => {
      if (path === '/') {
        return isHomePath(pathname);
      }

      return pathname.startsWith(path);
    },
    [pathname]
  );

  const renderNavSlot = useCallback(
    (slotKey: NavItemKey) => {
      if (slotKey === 'coach') {
        return (
          <NavSlotButton
            key="coach"
            active={false}
            label={t(NAV_DESTINATIONS.coach.labelKey)}
            onPress={handleCoachPress}
            icon={
              <CoachUnreadBadgeIcon
                color={plated ? theme.colors.text.secondary : theme.colors.text.tertiary}
                size={theme.iconSize.md}
                strokeWidth={theme.borderWidth.medium}
              />
            }
          />
        );
      }

      if (!isNavItemAvailable(slotKey, isCycleActive)) {
        return null;
      }

      const slot = NAV_SLOTS[slotKey];
      const { alsoActiveFor, prefetch } = slot;
      const { icon: Icon, route: destination } = NAV_DESTINATIONS[slotKey];
      const active =
        isPathActive(slot.activePath ?? destination) ||
        (!!alsoActiveFor && isPathActive(alsoActiveFor));

      const go = () => router.navigate(destination);

      return (
        <NavSlotButton
          key={slotKey}
          active={active}
          label={t(NAV_DESTINATIONS[slotKey].labelKey)}
          accessibilityLabel={
            slotKey === 'checkin' && weeklyReview?.ready
              ? t('common.joinDot', {
                  first: t(NAV_DESTINATIONS[slotKey].labelKey),
                  second: t('weeklyReview.ready'),
                })
              : t(NAV_DESTINATIONS[slotKey].labelKey)
          }
          badge={Boolean(slotKey === 'checkin' && weeklyReview?.ready)}
          onPress={() => {
            if (!active || slot.navigateWhenActive) {
              go();
            }
          }}
          onPressIn={
            prefetch && !active
              ? () => {
                  router.prefetch(destination);
                }
              : undefined
          }
          icon={
            <Icon
              size={theme.iconSize.md}
              color={active ? activeColor : inactiveColor}
              strokeWidth={active ? theme.strokeWidth.medium : theme.borderWidth.medium}
            />
          }
        />
      );
    },
    [
      activeColor,
      handleCoachPress,
      inactiveColor,
      isPathActive,
      isCycleActive,
      plated,
      router,
      t,
      theme,
      weeklyReview?.ready,
    ]
  );

  const homeActive = isPathActive('/');
  const cameraFabActive = isPathActive('/app/nutrition/ai-camera');

  return (
    <View
      className="border-t border-border-dark"
      onLayout={handleBarLayout}
      style={{
        backgroundColor: theme.colors.background.card,
        paddingBottom: insets.bottom,
        ...(visible ? null : { display: 'none' }),
        ...(plated
          ? {
              borderTopWidth: skin.outline.strong,
              borderTopColor: skin.tones.dark.outline,
            }
          : {}),
      }}
    >
      <View className={`relative flex-row items-stretch py-2 ${plated ? 'px-0.5' : 'px-4'}`}>
        <NavSlotButton
          active={homeActive}
          label={t('home.navigation.home')}
          onPress={() => {
            if (!homeActive) {
              router.navigate(HOME_ROUTE);
            }
          }}
          icon={
            <Home
              size={theme.iconSize.md}
              color={homeActive ? activeColor : inactiveColor}
              strokeWidth={homeActive ? theme.strokeWidth.medium : theme.borderWidth.medium}
            />
          }
        />

        {renderNavSlot(navSlot1)}

        {centerAction ? (
          <CenterNavControl
            mode={centerAction}
            canRecord={voiceReady}
            canSwitch={canSwitchCenter}
            onSetupVoice={openSetupFromMicrophone}
            autoSendSeconds={voiceAutoSendSeconds}
            cameraActive={cameraFabActive}
            onCameraPress={handleCameraPress}
            frameHeight={resolvedFrameHeight}
          />
        ) : null}

        {renderNavSlot(navSlot2)}

        {renderNavSlot(navSlot3)}
      </View>
    </View>
  );
});
