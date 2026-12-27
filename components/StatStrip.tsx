import type { ComponentType } from 'react';
import { Pressable, type StyleProp, Text, type TextStyle, View } from 'react-native';

import { FlexRules } from '@/components/skin/FlexRules';
import { PlatedStatTile } from '@/components/skin/PlatedStatTile';
import { SkinBox } from '@/components/skin/SkinBox';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

export type StatStripIcon = ComponentType<{ size: number; color: string }>;

export type StatStripItem = {
  key: string;
  value: string;
  unit?: string;
  label: string;
  valueColor?: string;
  blurStyle?: StyleProp<TextStyle>;
  plateTone?: ToneName;
  icon?: { Glyph: StatStripIcon; color: string };
  onPress?: () => void;
  accessibilityLabel?: string;
};

export type StatStripSurface = 'card' | 'page' | 'colorfulCard';

export type StatStripPlating = 'tiles' | 'strip' | 'box';

type StatStripProps = {
  items: StatStripItem[];
  className?: string;
  size?: 'md' | 'lg';
  surface?: StatStripSurface;
  platedAs?: StatStripPlating;
};

type ThemeColors = ReturnType<typeof useTheme>['colors'];

type StatStripColors = {
  background: string;
  border: string;
  label: string;
  unit: string;
  value: string;
};

const SIZE = {
  md: { value: 'text-base', unit: 'text-[10px]', label: 'text-xs', cell: 'py-2.5' },
  lg: { value: 'text-2xl', unit: 'text-sm', label: 'text-sm', cell: 'py-3' },
} as const;

function statStripColors(colors: ThemeColors, surface: StatStripSurface): StatStripColors {
  if (surface === 'colorfulCard') {
    return {
      background: colors.colorfulCard.panel,
      border: colors.text.primary30,
      label: colors.colorfulCard.inkSecondary,
      unit: colors.colorfulCard.inkSecondary,
      value: colors.colorfulCard.ink,
    };
  }

  return {
    background: surface === 'page' ? colors.background.primary : colors.background.card,
    border: colors.border.light,
    label: colors.text.secondary,
    unit: colors.text.secondary,
    value: colors.text.primary,
  };
}

function StatStripBody({
  item,
  colors,
  size,
}: {
  item: StatStripItem;
  colors: StatStripColors;
  size: NonNullable<StatStripProps['size']>;
}) {
  const type = SIZE[size];

  return (
    <View className={`flex-1 items-center justify-center px-1 ${type.cell}`}>
      <View className="flex-row items-center">
        {item.icon ? (
          <View className="mr-[3px]">
            <item.icon.Glyph size={13} color={item.icon.color} />
          </View>
        ) : null}
        <Text
          className={`tabular-nums ${type.value} font-semibold`}
          maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
          numberOfLines={1}
          style={[{ color: item.valueColor ?? colors.value }, item.blurStyle]}
        >
          {item.value}
        </Text>
        {item.unit ? (
          <Text
            className={`ml-1 font-medium ${type.unit}`}
            maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
            style={{ color: colors.unit }}
          >
            {item.unit}
          </Text>
        ) : null}
      </View>
      <Text
        className={`mt-0.5 text-center font-medium ${type.label}`}
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        numberOfLines={2}
        style={{ color: colors.label }}
      >
        {item.label}
      </Text>
    </View>
  );
}

function RuledStatStrip({
  boxed,
  className,
  colors,
  items,
  size,
}: {
  boxed: boolean;
  className?: string;
  colors: StatStripColors;
  items: StatStripItem[];
  size: NonNullable<StatStripProps['size']>;
}) {
  const Container = boxed ? SkinBox : View;

  return (
    <Container
      className={`flex-row items-stretch overflow-hidden rounded-card ${className ?? ''}`}
      style={{
        backgroundColor: colors.background,
        borderColor: colors.border,
        borderWidth: 1,
      }}
    >
      {items.map((item, index) => {
        const body = <StatStripBody item={item} colors={colors} size={size} />;

        return (
          <View key={item.key} className="flex-1 flex-row items-stretch">
            {index > 0 ? (
              <View className="my-2.5 w-px" style={{ backgroundColor: colors.border }} />
            ) : null}
            {item.onPress ? (
              <Pressable
                accessibilityLabel={item.accessibilityLabel}
                accessibilityRole="button"
                className="flex-1 flex-row"
                onPress={item.onPress}
              >
                {body}
              </Pressable>
            ) : (
              body
            )}
          </View>
        );
      })}
    </Container>
  );
}

function PlatedStatTiles({
  className,
  items,
  size,
}: {
  className?: string;
  items: StatStripItem[];
  size: NonNullable<StatStripProps['size']>;
}) {
  const skin = usePlatedSkin();
  const raisedRoom = items.some((item) => item.onPress) ? skin.plateOffset.sm : 0;

  return (
    <FlexRules mode="strict">
      <View className={`flex-row items-stretch gap-1.5 ${className ?? ''}`}>
        {items.map((item) => (
          <View
            key={item.key}
            className="min-w-0 flex-1 flex-row items-stretch"
            style={{ paddingBottom: item.onPress ? 0 : raisedRoom }}
          >
            <PlatedStatTile
              centered
              compact={size !== 'lg'}
              tone={item.plateTone ?? 'dark'}
              icon={item.icon?.Glyph}
              label={item.label}
              value={item.value}
              unit={item.unit}
              blurStyle={item.blurStyle}
              onPress={item.onPress}
              accessibilityLabel={item.accessibilityLabel}
              testID={`stat-${item.key}`}
            />
          </View>
        ))}
      </View>
    </FlexRules>
  );
}

export function StatStrip({
  className,
  items,
  platedAs = 'tiles',
  size = 'md',
  surface = 'card',
}: StatStripProps) {
  const { colors, skin } = useTheme();

  if (items.length === 0) {
    return null;
  }

  if (isPlated(skin) && platedAs === 'tiles') {
    return <PlatedStatTiles className={className} items={items} size={size} />;
  }

  return (
    <RuledStatStrip
      boxed={platedAs === 'box'}
      className={className}
      colors={statStripColors(colors, surface)}
      items={items}
      size={size}
    />
  );
}
