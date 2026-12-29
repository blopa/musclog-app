import { useIsFocused, usePathname, useRouter } from 'expo-router';
import { Home } from 'lucide-react-native';
import { NavBar } from 'platework/src/components/NavBar';
import { NavBarItem } from 'platework/src/components/NavBarItem';
import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent } from 'react-native';
import { useSafeAreaFrame } from 'react-native-safe-area-context';

import { useCoach } from '@/components/CoachContext';
import { CoachUnreadBadgeIcon } from '@/components/CoachUnreadBadgeIcon';
import { CenterNavControl } from '@/components/navigation/CenterNavControl';
import { HOME_ROUTE, isHomePath, NAV_DESTINATIONS } from '@/components/navigation/navDestinations';
import type { NavItemKey } from '@/constants/settings';
import { useSmartCamera } from '@/context/SmartCameraContext';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useNavCenterAction } from '@/hooks/useNavCenterAction';
import { isNavItemAvailable, useNavigationItems } from '@/hooks/useNavigationItems';
import { useSettings } from '@/hooks/useSettings';
import { useWeeklyReviewStatus } from '@/hooks/useWeeklyReviewStatus';
import { openSpeechSetup } from '@/services/speech/speechSetupPrompt';
import { newBottomBarId, showBottomBar } from '@/utils/bottomBarInset';
import { canSwitchCenterAction } from '@/utils/voiceInput';

type NavigationMenuProps = {
  visible?: boolean;
};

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
}: NavigationMenuProps) {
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
  const { height: frameHeight } = useSafeAreaFrame();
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
    () => openCamera({ showBarcodeTextSearch: true }),
    [openCamera]
  );

  // NavigationMenu wires this straight into `onPress`, so React Native would hand openCoach a
  // GestureResponderEvent as its options argument. Swallow it.
  const handleCoachPress = useCallback(() => openCoach(), [openCoach]);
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
          <NavBarItem
            key="coach"
            active={false}
            label={t(NAV_DESTINATIONS.coach.labelKey)}
            onPress={handleCoachPress}
            icon={CoachUnreadBadgeIcon}
          />
        );
      }

      if (!isNavItemAvailable(slotKey, isCycleActive)) {
        return null;
      }

      const slot = NAV_SLOTS[slotKey];
      const { alsoActiveFor, prefetch } = slot;
      const { icon, route: destination } = NAV_DESTINATIONS[slotKey];
      const active =
        isPathActive(slot.activePath ?? destination) ||
        (!!alsoActiveFor && isPathActive(alsoActiveFor));

      const go = () => router.navigate(destination);

      return (
        <NavBarItem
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
          icon={icon}
        />
      );
    },
    [handleCoachPress, isPathActive, isCycleActive, router, t, weeklyReview?.ready]
  );

  const homeActive = isPathActive('/');
  const cameraFabActive = isPathActive('/app/nutrition/ai-camera');

  return (
    <NavBar bottomInset={insets.bottom} visible={visible} onLayout={handleBarLayout}>
      <NavBarItem
        active={homeActive}
        label={t('home.navigation.home')}
        onPress={() => {
          if (!homeActive) {
            router.navigate(HOME_ROUTE);
          }
        }}
        icon={Home}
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
          frameHeight={frameHeight}
        />
      ) : null}

      {renderNavSlot(navSlot2)}

      {renderNavSlot(navSlot3)}
    </NavBar>
  );
});
