import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight, LucideIcon } from 'lucide-react-native';
import { ReactNode } from 'react';
import { Image, ImageSourcePropType, Text, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker, StickerPhoto } from '@/components/skin/Sticker';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

import { GenericCard } from './GenericCard';

type DetailedItemCardProps = {
  item: {
    name: string;
    media: ImageSourcePropType | { icon: LucideIcon; color: string };
    itemOne: { value: string | number; icon: LucideIcon };
    itemTwo: { value: string | number; icon: LucideIcon };
    itemThree: { value: string | number; icon: LucideIcon };
  };
  onPress?: () => void;
  ctaLabel?: ReactNode;
  description?: string;
};

export function DetailedItemCard({ item, onPress, ctaLabel, description }: DetailedItemCardProps) {
  const theme = useTheme();
  const skin = isPlated(theme.skin) ? theme.skin : undefined;
  const displayFont = useDisplayFont();
  const showMedia = !useIsCramped();

  if (skin) {
    const media = item.media;
    const metrics: { key: string; tone: ToneName; metric: (typeof item)['itemOne'] }[] = [
      { key: 'first', tone: 'yellow', metric: item.itemOne },
      { key: 'second', tone: 'paper', metric: item.itemTwo },
      { key: 'third', tone: 'primary', metric: item.itemThree },
    ];
    return (
      <GenericCard
        variant="flat"
        onPress={onPress}
        isPressable={onPress != null}
        accessibilityRole={onPress ? 'button' : undefined}
      >
        <View className="flex-row items-center gap-3 p-3">
          {showMedia ? (
            <Sticker size={56} tilt={-3} tone="cyan">
              {(ink) =>
                typeof media === 'object' && 'icon' in media ? (
                  <media.icon size={theme.iconSize.xl} color={ink} />
                ) : (
                  <StickerPhoto source={media} />
                )
              }
            </Sticker>
          ) : null}
          <View className="min-w-0 flex-1 gap-1">
            {ctaLabel}
            <Text
              className="text-lg font-bold leading-tight text-text-primary"
              numberOfLines={2}
              style={displayFont}
            >
              {item.name}
            </Text>
            {description ? (
              <Text className="text-sm text-text-secondary">{description}</Text>
            ) : null}
            <View className="mt-1 flex-row flex-wrap gap-1">
              {metrics.map(({ key, metric, tone }) => {
                const Icon = metric.icon;
                return (
                  <SkinSurface
                    key={key}
                    tone={tone}
                    plate="none"
                    radius={3}
                    faceClassName="flex-row items-center gap-1 px-1.5 py-0.5"
                  >
                    <Icon size={theme.iconSize.xs} color={skin.tones[tone].ink} />
                    <Text className="text-xs font-semibold" style={{ color: skin.tones[tone].ink }}>
                      {metric.value}
                    </Text>
                  </SkinSurface>
                );
              })}
            </View>
          </View>
          {onPress ? (
            <Sticker size={24} tone="primary">
              {(ink) => <ChevronRight size={theme.iconSize.sm} color={ink} />}
            </Sticker>
          ) : null}
        </View>
      </GenericCard>
    );
  }

  return (
    <GenericCard variant="flat" isPressable={true} onPress={onPress}>
      <View className="flex-row items-center gap-4 p-4">
        {showMedia ? (
          <View className="relative h-20 w-20 shrink-0 overflow-hidden rounded-control bg-bg-tint">
            {typeof item.media === 'object' && 'icon' in item.media ? (
              <item.media.icon
                size={theme.iconSize.xl}
                color={item.media.color}
                style={{ alignSelf: 'center', marginTop: 'auto', marginBottom: 'auto' }}
              />
            ) : (
              <Image source={item.media} className="h-full w-full" resizeMode="cover" />
            )}
            <LinearGradient
              colors={['transparent', theme.colors.overlay.scrim60]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{
                position: 'absolute',
                top: theme.spacing.padding.zero,
                left: theme.spacing.padding.zero,
                right: theme.spacing.padding.zero,
                bottom: theme.spacing.padding.zero,
              }}
            />
          </View>
        ) : null}

        <View className="min-w-0 flex-1 gap-1">
          {ctaLabel}
          <Text
            className="mt-1 text-lg font-semibold leading-tight text-text-primary"
            numberOfLines={2}
          >
            {item.name}
          </Text>
          {description ? <Text className="text-sm text-text-secondary">{description}</Text> : null}

          <View className="mt-1 flex-row flex-wrap items-center gap-x-3 gap-y-1">
            <View className="flex-row items-center gap-1">
              <item.itemOne.icon size={theme.iconSize.sm} color={theme.colors.text.secondary} />
              <Text className="text-sm" style={{ color: theme.colors.overlay.ink60 }}>
                {item.itemOne.value}
              </Text>
            </View>
            <View className="flex-row items-center gap-1">
              <item.itemTwo.icon size={theme.iconSize.sm} color={theme.colors.text.secondary} />
              <Text className="text-sm" style={{ color: theme.colors.overlay.ink60 }}>
                {item.itemTwo.value}
              </Text>
            </View>
            <View className="flex-row items-center gap-1">
              <item.itemThree.icon size={theme.iconSize.sm} color={theme.colors.text.secondary} />
              <Text className="text-sm font-medium" style={{ color: theme.colors.overlay.ink80 }}>
                {item.itemThree.value}
              </Text>
            </View>
          </View>
        </View>

        <View className="self-center">
          <ChevronIndicator
            icon={ChevronRight}
            size={theme.iconSize.md}
            color={theme.colors.text.tertiary}
          />
        </View>
      </View>
    </GenericCard>
  );
}
