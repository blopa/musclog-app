import type { ReactNode } from 'react';
import { Pressable, type StyleProp, Text, type TextStyle, View } from 'react-native';

import { FlexRules } from '@/components/skin/FlexRules';
import { SkinBox } from '@/components/skin/SkinBox';
import { SkinReadout } from '@/components/skin/SkinReadout';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import type { PlatedSkin, SkinTone, ToneName } from '@/utils/skin';

export type StatStripItem = {
  key: string;
  value: string;
  unit?: string;
  label: string;
  valueColor: string;
  icon?: ReactNode;
  valueStyle?: StyleProp<TextStyle>;
  plateTone?: ToneName;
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
  platedSkin?: PlatedSkin;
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
  platedSkin,
  size = 'md',
}: StatStripProps) {
  if (items.length === 0) {
    return null;
  }

  const type = SIZE[size];
  const platedValueWeight = size === 'lg' ? 'font-bold' : 'font-semibold';

  const renderBody = (item: StatStripItem, tone?: SkinTone) => (
    <View className={`flex-1 items-center justify-center px-1 ${type.cell}`}>
      <View className={platedSkin ? 'max-w-full flex-row items-baseline' : 'flex-row items-center'}>
        {item.icon ?? null}
        <Text
          className={`tabular-nums ${type.value} ${platedSkin ? `min-w-0 shrink italic ${platedValueWeight}` : 'font-semibold'}`}
          maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
          numberOfLines={1}
          adjustsFontSizeToFit={platedSkin ? true : undefined}
          minimumFontScale={platedSkin ? 0.75 : undefined}
          style={[{ color: tone?.ink ?? item.valueColor }, item.valueStyle]}
        >
          {item.value}
        </Text>
        {item.unit ? (
          <Text
            className={`ml-1 font-medium ${type.unit}`}
            maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
            style={{ color: tone?.inkSoft ?? palette.unit }}
          >
            {item.unit}
          </Text>
        ) : null}
      </View>
      <Text
        className={`mt-0.5 text-center font-medium ${type.label}`}
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        numberOfLines={2}
        style={{ color: tone?.inkSoft ?? palette.label }}
      >
        {item.label}
      </Text>
    </View>
  );

  const renderCell = (item: StatStripItem) => {
    const toneName = item.plateTone ?? 'dark';

    if (platedSkin && !item.onPress) {
      return (
        <SkinReadout
          accent={item.plateTone ? platedSkin.tones[toneName].fill : undefined}
          background={palette.background}
          border={palette.border}
          className="min-w-0 flex-1"
          testID={`stat-readout-${item.key}`}
        >
          {renderBody(item)}
        </SkinReadout>
      );
    }

    const body = platedSkin ? (
      <SkinSurface
        className="min-w-0 flex-1"
        faceRules="strict"
        tone={toneName}
        plate="sm"
        radius={4}
        testID={`stat-plate-${item.key}`}
      >
        {renderBody(item, platedSkin.tones[toneName])}
      </SkinSurface>
    ) : (
      renderBody(item)
    );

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

  if (platedSkin) {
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
