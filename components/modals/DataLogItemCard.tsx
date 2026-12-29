import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { GenericCard } from 'platework/src/components/GenericCard';
import { PlatedOverflowMenuKey } from 'platework/src/components/PlatedOverflowMenuKey';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { PlatedOptionCard, PlatedOptionTile } from 'platework/src/skin/PlatedOptionRow';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type MaterialIconName = ComponentProps<typeof MaterialIcons>['name'];

type DataLogItemCardProps = {
  index: number;
  name: string;
  subtitle: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  isFavorite: boolean;
  onPress: () => void;
};

export function DataLogItemCard({
  index,
  name,
  subtitle,
  icon,
  iconColor,
  iconBgColor,
  isFavorite,
  onPress,
}: DataLogItemCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const cramped = useIsCramped();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  const iconName = icon as MaterialIconName;

  const iconElement = ({ size, color }: { size: number; color: string }) => (
    <MaterialIcons name={iconName} size={size} color={color} />
  );
  const details = (
    <>
      <View className="flex-row items-center gap-2">
        <Text
          className="min-w-0 flex-1 text-base font-semibold leading-snug text-text-primary"
          style={plated ? displayFont : undefined}
        >
          {name}
        </Text>
        {isFavorite ? (
          <MaterialIcons name="star" size={16} color={theme.colors.accent.primary} />
        ) : null}
      </View>
      {subtitle ? (
        <Text className="text-sm font-medium text-text-secondary">{subtitle}</Text>
      ) : null}
    </>
  );
  const menuLabel = t('common.a11y.moreOptions');
  const moreButton = plated ? (
    <PlatedOverflowMenuKey
      accessibilityLabel={menuLabel}
      className="size-8 shrink-0 items-center justify-center"
      onPress={onPress}
      hitSlop={6}
    />
  ) : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={menuLabel}
      className="size-8 shrink-0 items-center justify-center rounded-full active:opacity-70"
      onPress={onPress}
    >
      <MaterialIcons name="more-vert" size={20} color={theme.colors.text.secondary} />
    </Pressable>
  );

  if (plated) {
    return (
      <PlatedOptionCard index={index} selected={false} onPress={onPress}>
        {() => (
          <>
            {cramped ? null : <PlatedOptionTile index={index} icon={iconElement} />}
            <View className="min-w-0 flex-1">{details}</View>
            {moreButton}
          </>
        )}
      </PlatedOptionCard>
    );
  }

  return (
    <GenericCard variant="flat" isPressable onPress={onPress}>
      <View className="flex-row items-center gap-2 px-4 py-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-4">
          {cramped ? null : (
            <View
              className="size-10 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: iconBgColor }}
            >
              <MaterialIcons name={iconName} size={20} color={iconColor} />
            </View>
          )}
          <View className="min-w-0 flex-1">{details}</View>
        </View>
        {moreButton}
      </View>
    </GenericCard>
  );
}

export function DataLogItemCardSkeleton() {
  const theme = useTheme();
  const plated = isPlated(theme.skin);

  return (
    <SkinBox
      className="rounded-card border p-4"
      style={{
        backgroundColor: theme.colors.background.card,
        borderColor: theme.colors.background.ink5,
      }}
    >
      <View className="flex-row items-center gap-4">
        <SkeletonLoader
          width={plated ? 44 : 40}
          height={plated ? 44 : 40}
          borderRadius={plated ? theme.borderRadius.inner : 20}
        />
        <View className="flex-1 gap-2">
          <SkeletonLoader width="70%" height={16} />
          <SkeletonLoader width="50%" height={14} />
        </View>
      </View>
    </SkinBox>
  );
}
