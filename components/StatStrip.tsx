import type { ReactNode } from 'react';
import { Pressable, type StyleProp, Text, type TextStyle, View } from 'react-native';

import { FlexRules } from '@/components/skin/FlexRules';
import { PlatedStatTile } from '@/components/skin/PlatedStatTile';
import { SkinBox } from '@/components/skin/SkinBox';
import { SkinReadout } from '@/components/skin/SkinReadout';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { contrastLineOn } from '@/theme.color';
import { fitLineFontSize } from '@/utils/fitText';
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
  accentGround?: string;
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
  /** Plated, draws each readout as a `PlatedStatTile` banded in its `plateTone`. */
  filled?: boolean;
  platedSkin?: PlatedSkin;
};

const SIZE = {
  md: {
    value: 'text-base',
    valueSize: 16,
    lineHeight: 24,
    unitSize: 10,
    unit: 'text-[10px]',
    label: 'text-xs',
    cell: 'py-2.5',
  },
  lg: {
    value: 'text-2xl',
    valueSize: 24,
    lineHeight: 32,
    unitSize: 14,
    unit: 'text-sm',
    label: 'text-sm',
    cell: 'py-3',
  },
} as const;

function StatStripBody({
  item,
  palette,
  plated = false,
  size,
  tone,
}: {
  item: StatStripItem;
  palette: StatStripPalette;
  plated?: boolean;
  size: NonNullable<StatStripProps['size']>;
  tone?: SkinTone;
}) {
  const type = SIZE[size];
  const platedValueWeight = size === 'lg' ? 'font-bold' : 'font-semibold';

  const { width, fontScale, onLayout } = useMeasuredWidth();
  const effectiveScale = Math.min(MAX_CHROME_FONT_SCALE, Math.max(1, fontScale));
  const unitRoom = item.unit ? item.unit.length * type.unitSize * 0.65 * effectiveScale + 4 : 0;
  const iconRoom = item.icon ? 20 : 0;
  const valueSize = fitLineFontSize(
    item.value,
    width === null ? null : Math.max(1, width - unitRoom - iconRoom),
    {
      maxSize: type.valueSize,
      minSize: type.valueSize * 0.75,
      fontScale: effectiveScale,
      glyphWidthRatio: 0.66,
    }
  );

  // In a plated column this must contribute its intrinsic height, not a zero flex basis.
  // The text may fit to the assigned width; it must never negotiate the row's height.
  return (
    <View
      className={`${plated ? '' : 'flex-1'} items-center justify-center px-1 ${type.cell}`}
      style={plated ? { flexBasis: 'auto', flexGrow: 1, flexShrink: 0 } : undefined}
    >
      <View
        className={
          plated ? 'flex-row items-baseline justify-center self-stretch' : 'flex-row items-center'
        }
        onLayout={plated ? onLayout : undefined}
      >
        {item.icon ?? null}
        <Text
          className={`tabular-nums ${type.value} ${plated ? `min-w-0 shrink italic ${platedValueWeight}` : 'font-semibold'}`}
          maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
          numberOfLines={1}
          style={[
            { color: tone?.ink ?? item.valueColor },
            plated ? { fontSize: valueSize, lineHeight: type.lineHeight } : undefined,
            item.valueStyle,
          ]}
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
}

export function StatStrip({
  boxed = false,
  className,
  filled = false,
  items,
  palette,
  platedSkin,
  size = 'md',
}: StatStripProps) {
  if (items.length === 0) {
    return null;
  }

  const renderCell = (item: StatStripItem) => {
    const toneName = item.plateTone ?? 'dark';

    if (platedSkin && !item.onPress && filled) {
      return (
        <PlatedStatTile
          centered
          compact
          tone={toneName}
          label={item.label}
          value={item.unit ? `${item.value} ${item.unit}` : item.value}
          blurStyle={item.valueStyle}
        />
      );
    }

    if (platedSkin && !item.onPress) {
      return (
        <SkinReadout
          accent={
            item.plateTone
              ? contrastLineOn(
                  platedSkin.tones[toneName].fill,
                  palette.background,
                  palette.accentGround
                )
              : undefined
          }
          background={palette.background}
          border={palette.border}
          className="min-w-0 flex-1"
          testID={`stat-readout-${item.key}`}
        >
          <StatStripBody item={item} palette={palette} plated size={size} />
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
        <StatStripBody
          item={item}
          palette={palette}
          plated
          size={size}
          tone={platedSkin.tones[toneName]}
        />
      </SkinSurface>
    ) : (
      <StatStripBody item={item} palette={palette} size={size} />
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
