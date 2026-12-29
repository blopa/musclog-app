import { useRouter } from 'expo-router';
import { AnimatedContent } from 'platework/src/components/AnimatedContent';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated } from 'platework/src/theme/skin';
import { createElement, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useCoach } from '@/components/CoachContext';
import { UserMenuModal } from '@/components/modals/UserMenuModal';
import { useDisplayName } from '@/hooks/useDisplayName';
import { useTheme } from '@/hooks/useTheme';
import { useUser } from '@/hooks/useUser';
import { isProduction } from '@/utils/app';
import { getAvatarStickerTone } from '@/utils/avatarColorUtils';
import { getAvatarDisplayProps } from '@/utils/avatarUtils';
import { selectionHaptic } from '@/utils/feedbackHaptics';

export function HomeHeader({ today }: { today: Date }) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { openCoach } = useCoach();
  const { user, isLoading } = useUser();
  const [isMenuVisible, setIsMenuVisible] = useState(false);

  const locale = i18n.resolvedLanguage ?? i18n.language;
  const headerDate = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'short', day: 'numeric' }).format(
        today
      ),
    [locale, today]
  );
  const avatar = user?.avatarIcon
    ? getAvatarDisplayProps(theme, user.avatarIcon, user.avatarColor)
    : null;
  const displayName = useDisplayName(user?.fullName);
  const initial = displayName.charAt(0).toUpperCase();

  let avatarContent;
  if (isLoading) {
    avatarContent = <SkeletonLoader width={44} height={44} borderRadius={22} />;
  } else if (plated) {
    avatarContent = (
      <Sticker size={44} tone={getAvatarStickerTone(user?.avatarColor)} tilt={-4}>
        {(ink) =>
          avatar ? (
            createElement(avatar.IconComponent, { size: theme.iconSize.lg, color: ink })
          ) : (
            <Text style={[displayFont, { color: ink, fontSize: 20 }]}>{initial}</Text>
          )
        }
      </Sticker>
    );
  } else {
    avatarContent = (
      <AnimatedContent>
        <View
          className="h-11 w-11 items-center justify-center overflow-hidden rounded-full border"
          style={{
            borderColor: avatar ? avatar.color : theme.colors.accent.primary,
            backgroundColor: avatar ? avatar.backgroundColor : theme.colors.background.imageLight,
          }}
        >
          {avatar ? (
            createElement(avatar.IconComponent, {
              size: theme.iconSize.lg,
              color: avatar.color,
            })
          ) : (
            <Text className="text-base font-semibold text-text-primary">{initial}</Text>
          )}
        </View>
      </AnimatedContent>
    );
  }

  return (
    <>
      <View className="flex-row items-center gap-3 px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.accountMenu')}
          className="active:opacity-70"
          onPress={() => {
            selectionHaptic();
            setIsMenuVisible(true);
          }}
          testID="home-account-menu"
        >
          {avatarContent}
        </Pressable>
        <Text
          accessibilityRole="header"
          className={`min-w-0 flex-1 text-right ${plated ? 'text-base text-text-secondary' : 'text-2xl font-bold text-text-primary'}`}
          style={plated ? displayFont : null}
          numberOfLines={1}
        >
          {headerDate}
        </Text>
      </View>

      <UserMenuModal
        visible={isMenuVisible}
        onClose={() => setIsMenuVisible(false)}
        user={{
          name: displayName,
          avatarIcon: user?.avatarIcon,
          avatarColor: user?.avatarColor,
        }}
        onCoachPress={openCoach}
        onCyclePress={() => router.navigate('/app/cycle')}
        {...(!isProduction() && {
          onDebugMenuPress: () => router.navigate('/app/test/debug'),
          onDebugShortcutsPress: () => router.navigate('/app/test/debug-shortcuts'),
        })}
      />
    </>
  );
}
