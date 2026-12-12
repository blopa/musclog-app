import { Check, type LucideIcon } from 'lucide-react-native';
import { type ComponentType, type ReactNode } from 'react';
import { Image, Pressable, type PressableProps, Text, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useTheme } from '@/hooks/useTheme';
import type { ToneName } from '@/utils/skin';

const ROW_TONES: ToneName[] = ['pink', 'cyan', 'yellow', 'orange', 'lilac'];
const TILE_TILTS = [-3, 2, -2, 3, -1];
const TILE_SIZE = 44;
const INDICATOR_SIZE = 24;

export type OptionInk = { ink: string; inkSoft: string };

type PlatedOptionCardProps = Pick<
  PressableProps,
  | 'accessibilityLabel'
  | 'accessibilityRole'
  | 'accessibilityState'
  | 'aria-checked'
  | 'aria-disabled'
  | 'disabled'
  | 'onPress'
  | 'testID'
> & {
  index: number;
  selected: boolean;
  still?: boolean;
  dimmed?: boolean;
  children: (colors: OptionInk) => ReactNode;
};

export function PlatedOptionCard({
  index,
  selected,
  still = false,
  dimmed = false,
  children,
  ...pressableProps
}: PlatedOptionCardProps) {
  const theme = useTheme();
  const press = usePressTravel();
  const tones = theme.skin.tones;
  const tone: ToneName = selected ? 'primary' : 'dark';
  const colors = {
    ink: tones?.[tone].ink ?? theme.colors.text.primary,
    inkSoft: tones?.[tone].inkSoft ?? theme.colors.text.secondary,
  };

  return (
    <Pressable
      {...pressableProps}
      onPressIn={still ? undefined : press.onPressIn}
      onPressOut={still ? undefined : press.onPressOut}
      style={dimmed ? { opacity: theme.colors.opacity.medium } : undefined}
    >
      <SkinSurface
        tone={tone}
        plate="sm"
        plateTone={selected ? undefined : ROW_TONES[index % ROW_TONES.length]}
        outline="regular"
        outlineColor={tones?.dark.outline}
        tier="rect"
        radius={theme.borderRadius.card}
        press={still ? undefined : press.progress}
        faceStyle={{
          alignItems: 'center',
          flexDirection: 'row',
          gap: theme.spacing.gap.base,
          justifyContent: 'space-between',
          padding: theme.spacing.padding.md,
        }}
      >
        {children(colors)}
      </SkinSurface>
    </Pressable>
  );
}

type PlatedOptionTileProps = {
  index: number;
  icon?:
    | LucideIcon
    | ComponentType<{ size: number; color: string }>
    | ComponentType<{ size?: number; color?: string }>;
  imageUrl?: string;
  onImageError?: () => void;
  art?: ReactNode;
};

export function PlatedOptionTile({
  index,
  icon: Icon,
  imageUrl,
  onImageError,
  art,
}: PlatedOptionTileProps) {
  const theme = useTheme();
  const tone = ROW_TONES[index % ROW_TONES.length];
  const tilt = TILE_TILTS[index % TILE_TILTS.length];
  const photo = imageUrl?.trim();
  let content = art;

  if (photo) {
    content = (
      <Image
        source={{ uri: imageUrl }}
        style={{ height: '100%', width: '100%' }}
        resizeMode="cover"
        onError={onImageError}
      />
    );
  } else if (!content && Icon) {
    content = (
      <Icon
        size={theme.iconSize.lg}
        color={theme.skin.tones?.[tone].ink ?? theme.colors.text.primary}
      />
    );
  }

  return (
    <SkinSurface
      tone={photo || art ? 'dark' : tone}
      plate="sm"
      plateTone={tone}
      outline="regular"
      tier="rect"
      radius={theme.borderRadius.inner}
      style={{ transform: [{ rotate: `${tilt}deg` }] }}
      faceStyle={{
        alignItems: 'center',
        height: TILE_SIZE,
        justifyContent: 'center',
        overflow: 'hidden',
        width: TILE_SIZE,
      }}
    >
      {content}
    </SkinSurface>
  );
}

type PlatedOptionIndicatorProps = { selected: boolean; round: boolean; order?: number };

export function PlatedOptionIndicator({ selected, round, order }: PlatedOptionIndicatorProps) {
  const theme = useTheme();
  const ink = theme.skin.tones?.yellow.ink ?? theme.colors.text.primary;
  let mark = <View />;
  if (selected) {
    mark =
      order === undefined ? (
        <Check size={theme.iconSize.sm} color={ink} strokeWidth={4} />
      ) : (
        <Text className="text-xs font-semibold tabular-nums" style={{ color: ink }}>
          {order}
        </Text>
      );
  }

  return (
    <SkinSurface
      tone={selected ? 'yellow' : 'dark'}
      plate="none"
      outline="regular"
      tier="rect"
      radius={round ? theme.borderRadius.full : theme.borderRadius.tag}
      faceStyle={{
        alignItems: 'center',
        height: INDICATOR_SIZE,
        justifyContent: 'center',
        width: INDICATOR_SIZE,
      }}
    >
      {mark}
    </SkinSurface>
  );
}
