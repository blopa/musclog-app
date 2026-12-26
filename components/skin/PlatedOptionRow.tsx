import { Check, type LucideIcon } from 'lucide-react-native';
import { type ComponentType, type ReactNode } from 'react';
import {
  Image,
  type ImageSourcePropType,
  Pressable,
  type PressableProps,
  Text,
  View,
} from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { tiltFor, type ToneName } from '@/utils/skin';

const ROW_TONES: ToneName[] = ['pink', 'cyan', 'yellow', 'orange', 'lilac'];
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
  const { tones } = usePlatedSkin();
  const tone: ToneName = selected ? 'primary' : 'dark';
  const colors = { ink: tones[tone].ink, inkSoft: tones[tone].inkSoft };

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
        outlineColor={tones.dark.outline}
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

type PlatedChoiceRowProps = {
  index: number;
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
};

export function PlatedChoiceRow({
  index,
  title,
  subtitle,
  leading,
  selected,
  disabled,
  onPress,
  testID,
}: PlatedChoiceRowProps) {
  return (
    <PlatedOptionCard
      index={index}
      selected={selected}
      disabled={disabled}
      dimmed={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      testID={testID}
    >
      {({ ink, inkSoft }) => (
        <>
          {leading}
          {subtitle === undefined ? (
            <Text className="min-w-0 flex-1 text-base font-semibold" style={{ color: ink }}>
              {title}
            </Text>
          ) : (
            <View className="min-w-0 flex-1">
              <Text className="text-base font-semibold" style={{ color: ink }}>
                {title}
              </Text>
              <Text className="text-xs" style={{ color: inkSoft }}>
                {subtitle}
              </Text>
            </View>
          )}
          <PlatedOptionIndicator selected={selected} round />
        </>
      )}
    </PlatedOptionCard>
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
  fallbackSource?: ImageSourcePropType;
  art?: ReactNode;
};

export function PlatedOptionTile({
  index,
  icon: Icon,
  imageUrl,
  onImageError,
  fallbackSource,
  art,
}: PlatedOptionTileProps) {
  const theme = useTheme();
  const { tones } = usePlatedSkin();
  const tone = ROW_TONES[index % ROW_TONES.length];
  const tilt = tiltFor(index);
  const photo = imageUrl?.trim();
  const image = photo ? { uri: photo } : fallbackSource;
  let content = art;

  if (image) {
    content = (
      <Image
        source={image}
        style={{ height: '100%', width: '100%' }}
        resizeMode="cover"
        onError={onImageError}
      />
    );
  } else if (!content && Icon) {
    content = <Icon size={theme.iconSize.lg} color={tones[tone].ink} />;
  }

  return (
    <SkinSurface
      tone={image || art ? 'dark' : tone}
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
  const { ink } = usePlatedSkin().tones.yellow;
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
