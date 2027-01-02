import { useRouter } from 'expo-router';
import { Bug, Route, X } from 'lucide-react-native';
import { ListGroup } from 'platework/src/components/ListGroup';
import { ListRow } from 'platework/src/components/ListRow';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { Sticker, StickerPhoto } from 'platework/src/skin/Sticker';
import { isPlated } from 'platework/src/theme/skin';
import { createElement, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Image,
  ImageSourcePropType,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CoachUnreadBadgeIcon } from '@/components/CoachUnreadBadgeIcon';
import { NAV_DESTINATIONS } from '@/components/navigation/navDestinations';
import { Modal } from '@/components/theme/Modal';
import { type NavItemKey, type NavItemKeyList } from '@/constants/settings';
import { isNavItemAvailable, useNavigationItems } from '@/hooks/useNavigationItems';
import { useTheme } from '@/hooks/useTheme';
import { AvatarColor } from '@/types/AvatarColor';
import { AvatarIcon } from '@/types/AvatarIcon';
import { getAvatarStickerTone } from '@/utils/avatarColorUtils';
import { getAvatarDisplayProps } from '@/utils/avatarUtils';
import { selectionHaptic } from '@/utils/feedbackHaptics';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';

type UserMenuModalProps = {
  visible: boolean;
  onClose: () => void;
  user: {
    name: string;
    avatar?: ImageSourcePropType;
    avatarIcon?: AvatarIcon;
    avatarColor?: AvatarColor;
  };
  onCoachPress?: () => void;
  onProfilePress?: () => void;
  onSettingsPress?: () => void;
  onProgressPress?: () => void;
  onCyclePress?: () => void;
  onDebugMenuPress?: () => void;
  onDebugShortcutsPress?: () => void;
  modalOrigin?: string;
};

const USER_MENU_ORDER = [
  'profile',
  'progress',
  'cycle',
  'workouts',
  'food',
  'checkin',
  'notes',
  'coach',
  'settings',
] as const satisfies NavItemKeyList;

function CoachMenuIcon({ size, color }: { size: number; color: string }) {
  const theme = useTheme();

  return <CoachUnreadBadgeIcon color={color} size={size} strokeWidth={theme.borderWidth.medium} />;
}

export function UserMenuModal({
  visible,
  onClose,
  user,
  onCoachPress,
  onProfilePress,
  onSettingsPress,
  onProgressPress,
  onCyclePress,
  onDebugMenuPress,
  onDebugShortcutsPress,
  modalOrigin,
}: UserMenuModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const displayFont = useDisplayFont();
  const { rawSlots, isCycleActive } = useNavigationItems();

  const isInNav = (item: string) =>
    rawSlots[1] === item || rawSlots[2] === item || rawSlots[3] === item;

  const spinner = <ActivityIndicator size="small" color={theme.colors.accent.primary} />;

  const webBackdropStyle = useWebModalLayerStyle({ variant: 'fullscreen' });

  const [loadingItem, setLoadingItem] = useState<string | null>(null);

  const navigateAndClose = useCallback(
    (itemKey: string, navigateFn: () => void) => {
      selectionHaptic();
      setLoadingItem(itemKey);
      navigateFn();
      requestIdleCallback(() => {
        onClose();
        setLoadingItem(null);
      });
    },
    [onClose]
  );

  const pressHandlerOverrides: Partial<Record<NavItemKey, (() => void) | undefined>> = {
    profile: onProfilePress,
    progress: onProgressPress,
    cycle: onCyclePress,
    settings: onSettingsPress,
    coach: onCoachPress,
  };

  const menuItems = USER_MENU_ORDER.filter(
    (item) => !isInNav(item) && isNavItemAvailable(item, isCycleActive)
  )
    .map((item) => {
      const { icon: Icon, menuLabelKey, route } = NAV_DESTINATIONS[item];
      const navigate = pressHandlerOverrides[item] ?? (route ? () => router.navigate(route) : null);

      if (!navigate) {
        return null;
      }

      return {
        item,
        label: t(menuLabelKey),
        icon: item === 'coach' ? CoachMenuIcon : Icon,
        onPress: () => navigateAndClose(item, navigate),
      };
    })
    .filter((entry) => entry !== null);

  const renderAvatar = () => {
    if (user.avatarIcon) {
      return (
        <View className="h-full w-full items-center justify-center rounded-full">
          {createElement(
            getAvatarDisplayProps(theme, user.avatarIcon, user.avatarColor).IconComponent,
            {
              size: 24,
              color: getAvatarDisplayProps(theme, user.avatarIcon, user.avatarColor).color,
            }
          )}
        </View>
      );
    }

    if (user.avatar) {
      return <Image source={user.avatar} className="h-full w-full" resizeMode="cover" />;
    }

    return (
      <View className="h-full w-full items-center justify-center rounded-full">
        <Text className="text-lg font-semibold text-text-primary">
          {user.name?.charAt(0).toUpperCase() || 'G'}
        </Text>
      </View>
    );
  };

  const renderAvatarSticker = () => (
    <Sticker size={56} tone={getAvatarStickerTone(user.avatarColor)} tilt={-4}>
      {(ink) => {
        if (user.avatarIcon) {
          return createElement(
            getAvatarDisplayProps(theme, user.avatarIcon, user.avatarColor).IconComponent,
            { size: theme.iconSize.lg, color: ink }
          );
        }

        if (user.avatar) {
          return <StickerPhoto source={user.avatar} />;
        }

        return (
          <Text style={[displayFont, { color: ink, fontSize: 24 }]}>
            {user.name?.charAt(0).toUpperCase() || 'G'}
          </Text>
        );
      }}
    </Sticker>
  );

  return (
    <Modal
      modalOrigin={modalOrigin}
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={Platform.OS !== 'web'}
    >
      <Pressable
        accessible={false}
        focusable={false}
        className="flex-1"
        style={[{ backgroundColor: theme.colors.overlay.scrim60 }, webBackdropStyle]}
        onPress={onClose}
      >
        <SafeAreaView
          edges={['top']}
          className="flex-1 justify-start"
          style={
            Platform.OS === 'web'
              ? { display: 'flex', flexDirection: 'column', justifyContent: 'flex-start' }
              : undefined
          }
        >
          <View className="overflow-hidden rounded-b-sheet border-b border-border-dark bg-bg-card">
            <View className="border-b border-border-dark">
              <View className="flex-row items-center justify-between p-6">
                <View className="flex-row items-center gap-4">
                  {isPlated(theme.skin) ? (
                    renderAvatarSticker()
                  ) : (
                    <View
                      className="h-14 w-14 overflow-hidden rounded-full border-2"
                      style={{
                        borderColor: user.avatarIcon
                          ? getAvatarDisplayProps(theme, user.avatarIcon, user.avatarColor).color
                          : theme.colors.accent.primary,
                        backgroundColor: user.avatarIcon
                          ? getAvatarDisplayProps(theme, user.avatarIcon, user.avatarColor)
                              .backgroundColor
                          : theme.colors.background.imageLight,
                      }}
                    >
                      {renderAvatar()}
                    </View>
                  )}
                  <View>
                    <Text className="text-sm text-text-secondary">{t('userMenu.greeting')}</Text>
                    <Text className="pr-1 text-xl font-bold text-text-primary" style={displayFont}>
                      {user.name}
                    </Text>
                  </View>
                </View>
                <SkinPressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.close')}
                  className="h-10 w-10 items-center justify-center rounded-full bg-bg-tint active:bg-bg-cardElevated"
                  onPress={onClose}
                >
                  <X size={theme.iconSize.md} color={theme.colors.text.secondary} />
                </SkinPressable>
              </View>
            </View>

            <View className="py-2">
              <ListGroup flush>
                {menuItems.map(({ item, label, icon, onPress }) => (
                  <ListRow
                    key={item}
                    variant="grouped"
                    icon={icon}
                    title={label}
                    trailing={loadingItem === item ? spinner : null}
                    disabled={loadingItem === item}
                    onPress={onPress}
                  />
                ))}

                {onDebugMenuPress ? (
                  <ListRow
                    key="debug"
                    variant="grouped"
                    icon={Bug}
                    title={t('userMenu.debugPage')}
                    trailing={loadingItem === 'debug' ? spinner : null}
                    disabled={loadingItem === 'debug'}
                    onPress={() => {
                      navigateAndClose('debug', onDebugMenuPress);
                    }}
                  />
                ) : null}

                {onDebugShortcutsPress ? (
                  <ListRow
                    key="debugShortcuts"
                    variant="grouped"
                    icon={Route}
                    title={t('userMenu.debugShortcuts')}
                    trailing={loadingItem === 'debugShortcuts' ? spinner : null}
                    disabled={loadingItem === 'debugShortcuts'}
                    onPress={() => {
                      navigateAndClose('debugShortcuts', onDebugShortcutsPress);
                    }}
                  />
                ) : null}
              </ListGroup>
            </View>

            <View className="h-4" />
          </View>
        </SafeAreaView>
      </Pressable>
    </Modal>
  );
}
