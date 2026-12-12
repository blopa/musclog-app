import type { ReactNode } from 'react';
import { Pressable, type StyleProp, Text, type TextStyle, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';

export type StatStripItem = {
  key: string;
  value: string;
  unit?: string;
  label: string;
  valueColor: string;
  icon?: ReactNode;
  valueStyle?: StyleProp<TextStyle>;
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
};

const SIZE = {
  md: { value: 'text-base', unit: 'text-[10px]', label: 'text-xs', cell: 'py-2.5' },
  lg: { value: 'text-2xl', unit: 'text-sm', label: 'text-sm', cell: 'py-3' },
} as const;

export function StatStrip({
  boxed = false,
  className,
  items,
  palette,
  size = 'md',
}: StatStripProps) {
  if (items.length === 0) {
    return null;
  }

  const type = SIZE[size];

  const renderBody = (item: StatStripItem) => (
    <View className={`flex-1 items-center justify-center px-1 ${type.cell}`}>
      <View className="flex-row items-center">
        {item.icon ?? null}
        <Text
          className={`font-semibold tabular-nums ${type.value}`}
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

  const renderCell = (item: StatStripItem) => {
    if (!item.onPress) {
      return renderBody(item);
    }

    return (
      <Pressable
        accessibilityLabel={item.accessibilityLabel}
        accessibilityRole="button"
        className="flex-1 flex-row"
        onPress={item.onPress}
      >
        {renderBody(item)}
      </Pressable>
    );
  };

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
