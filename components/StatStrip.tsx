import type { ComponentType } from 'react';
import { Pressable, type StyleProp, Text, type TextStyle, View } from 'react-native';

import { FlexRules } from '@/components/skin/FlexRules';
import { PlatedStatTile } from '@/components/skin/PlatedStatTile';
import { SkinBox } from '@/components/skin/SkinBox';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

export type StatStripIcon = ComponentType<{ size: number; color: string }>;

export type StatStripItem = {
  key: string;
  value: string;
  unit?: string;
  label: string;
  valueColor: string;
  valueStyle?: StyleProp<TextStyle>;
  plateTone?: ToneName;
  icon?: { Glyph: StatStripIcon; color: string };
  onPress?: () => void;
  accessibilityLabel?: string;
};

export type StatStripPalette = {
  background: string;
  border: string;
  label: string;
  unit: string;
};

type StatStripProps = {
  items: StatStripItem[];
  palette: StatStripPalette;
  className?: string;
  size?: 'md' | 'lg';
  boxed?: boolean;
  flat?: boolean;
};

const SIZE = {
  md: { value: 'text-base', unit: 'text-[10px]', label: 'text-xs', cell: 'py-2.5' },
  lg: { value: 'text-2xl', unit: 'text-sm', label: 'text-sm', cell: 'py-3' },
} as const;

function StatStripBody({
  item,
  palette,
  size,
}: {
  item: StatStripItem;
  palette: StatStripPalette;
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
          style={[{ color: item.valueColor }, item.valueStyle]}
        >
          {item.value}
        </Text>
        {item.unit ? (
          <Text
            className={`ml-1 font-medium ${type.unit}`}
            maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
            style={{ color: palette.unit }}
          >
            {item.unit}
          </Text>
        ) : null}
      </View>
      <Text
        className={`mt-0.5 text-center font-medium ${type.label}`}
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        numberOfLines={2}
        style={{ color: palette.label }}
      >
        {item.label}
      </Text>
    </View>
  );
}

export function StatStrip({
  boxed = false,
  className,
  items,
  palette,
  flat = false,
  size = 'md',
}: StatStripProps) {
  const theme = useTheme();
  const plated = !flat && isPlated(theme.skin);

  if (items.length === 0) {
    return null;
  }

  const renderCell = (item: StatStripItem) => {
    if (plated) {
      return (
        <PlatedStatTile
          centered
          compact={size !== 'lg'}
          tone={item.plateTone ?? 'dark'}
          icon={item.icon?.Glyph}
          label={item.label}
          value={item.unit ? `${item.value} ${item.unit}` : item.value}
          blurStyle={item.valueStyle}
          onPress={item.onPress}
          accessibilityLabel={item.accessibilityLabel}
          testID={`stat-${item.onPress ? 'plate' : 'readout'}-${item.key}`}
        />
      );
    }

    const body = <StatStripBody item={item} palette={palette} size={size} />;

    if (!item.onPress) {
      return body;
    }

    return (
      <Pressable
        accessibilityLabel={item.accessibilityLabel}
        accessibilityRole="button"
        className="flex-1 flex-row"
        onPress={item.onPress}
      >
        {body}
      </Pressable>
    );
  };

  if (plated) {
    return (
      <FlexRules mode="strict">
        <View className={`flex-row items-stretch gap-1.5 ${className ?? ''}`}>
          {items.map((item) => (
            <View key={item.key} className="min-w-0 flex-1 flex-row items-stretch">
              {renderCell(item)}
            </View>
          ))}
        </View>
      </FlexRules>
    );
  }

  const Container = boxed ? SkinBox : View;

  return (
    <Container
      className={`flex-row items-stretch overflow-hidden rounded-card ${className ?? ''}`}
      style={{
        backgroundColor: palette.background,
        borderColor: palette.border,
        borderWidth: 1,
      }}
    >
      {items.map((item, index) => (
        <View key={item.key} className="flex-1 flex-row items-stretch">
          {index > 0 ? (
            <View className="my-2.5 w-px" style={{ backgroundColor: palette.border }} />
          ) : null}
          {renderCell(item)}
        </View>
      ))}
    </Container>
  );
}
