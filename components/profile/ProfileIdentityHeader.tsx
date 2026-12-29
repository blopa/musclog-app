import { Pencil, User } from 'lucide-react-native';
import { AnimatedContent } from 'platework/src/components/AnimatedContent';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SupporterBadge } from '@/components/supporter/SupporterBadge';
import type UserModel from '@/database/models/User';
import { useTheme } from '@/hooks/useTheme';
import { getAvatarStickerTone } from '@/utils/avatarColorUtils';
import { getAvatarDisplayProps } from '@/utils/avatarUtils';

type ProfileIdentityHeaderProps = {
  user: UserModel | null;
  isLoading: boolean;
  needsSetup: boolean;
  displayName: string;
  isSupporter: boolean;
  onEdit: () => void;
};

export function ProfileIdentityHeader({
  user,
  isLoading,
  needsSetup,
  displayName,
  isSupporter,
  onEdit,
}: ProfileIdentityHeaderProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const primaryInk = useSkinInk('primary', theme.colors.text.onAccent);
  const { t } = useTranslation();

  const avatar = user ? getAvatarDisplayProps(theme, user.avatarIcon, user.avatarColor) : null;
  const AvatarIcon = user?.avatarIcon && avatar ? avatar.IconComponent : null;
  const IconComponent = AvatarIcon ?? (needsSetup ? User : null);
  const flatIconColor = avatar?.color ?? theme.colors.accent.primary;

  return (
    <View className="mb-6 mt-5 items-center">
      {isLoading ? (
        <View className="items-center gap-3">
          <SkeletonLoader width={96} height={96} borderRadius={48} />
          <SkeletonLoader width={200} height={28} borderRadius={8} />
        </View>
      ) : (
        <AnimatedContent style={{ alignItems: 'center' }}>
          <>
            <View className="relative mb-3">
              {isPlated(theme.skin) ? (
                <Sticker size={96} tone={getAvatarStickerTone(user?.avatarColor)} tilt={-4}>
                  {(ink) => (IconComponent ? <IconComponent size={40} color={ink} /> : null)}
                </Sticker>
              ) : (
                <View
                  className="h-24 w-24 overflow-hidden rounded-full border-2"
                  style={{
                    borderColor: avatar?.color ?? theme.colors.accent.primary,
                    backgroundColor: avatar?.backgroundColor ?? theme.colors.tint.primary20,
                  }}
                >
                  {IconComponent ? (
                    <View className="h-full w-full items-center justify-center rounded-full">
                      <IconComponent size={32} color={flatIconColor} />
                    </View>
                  ) : null}
                </View>
              )}
              {needsSetup ? null : (
                <SkinPressable
                  tone="primary"
                  accessibilityRole="button"
                  accessibilityLabel={t('common.a11y.editProfile')}
                  className="absolute -bottom-1 -right-1 h-9 w-9 items-center justify-center rounded-full border-2 border-bg-primary"
                  style={{ backgroundColor: theme.colors.accent.primary }}
                  onPress={onEdit}
                >
                  <Pencil size={theme.iconSize.sm} color={primaryInk} />
                </SkinPressable>
              )}
            </View>
            <View className="mb-1 flex-row flex-wrap items-center justify-center gap-2 px-4">
              <Text
                className="shrink px-1 text-center text-xl font-semibold text-text-primary"
                style={displayFont}
              >
                {displayName}
              </Text>
              {isSupporter ? <SupporterBadge /> : null}
            </View>
            {user?.fitnessGoal ? (
              <Text className="text-center text-sm text-text-secondary">
                {t('profile.goal')}:{' '}
                {t(
                  `editFitnessDetails.fitnessGoalLabels.${user.fitnessGoal === 'weight_loss' ? 'weightLoss' : user.fitnessGoal}`
                )}
              </Text>
            ) : null}
          </>
        </AnimatedContent>
      )}
    </View>
  );
}
