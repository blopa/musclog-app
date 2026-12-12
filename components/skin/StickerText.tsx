import { Text, type TextStyle, View } from 'react-native';

import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

type StickerTextProps = {
  children: string;
  size: number;
  tone?: ToneName;
};

const OUTLINE_STEPS = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
] as const;

const HIDDEN_COPY = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
  'aria-hidden': true,
  pointerEvents: 'none',
  selectable: false,
} as const;

export function StickerText({ children, size, tone = 'primary' }: StickerTextProps) {
  const theme = useTheme();
  const display = useDisplayFont();
  const { skin } = theme;
  const base: TextStyle = {
    ...display,
    fontSize: size,
    lineHeight: Math.round(size * 1.15),
    includeFontPadding: false,
  };

  if (!isPlated(skin)) {
    return (
      <Text numberOfLines={1} style={[base, { color: theme.colors.text.primary }]}>
        {children}
      </Text>
    );
  }

  const palette = skin.tones[tone];
  const stroke = Math.max(2, Math.round(size / 14));
  const depth = Math.max(2, Math.round(size / 10));
  const copy = (dx: number, dy: number, color: string) => (
    <Text
      key={`${color}-${dx}-${dy}`}
      numberOfLines={1}
      {...HIDDEN_COPY}
      style={[base, { color, left: stroke + dx, position: 'absolute', top: stroke + dy }]}
    >
      {children}
    </Text>
  );

  return (
    <View style={{ padding: stroke, paddingBottom: stroke + depth, paddingRight: stroke + depth }}>
      {Array.from({ length: depth }, (_, step) => copy(step + 1, step + 1, palette.plate))}
      {OUTLINE_STEPS.map(([dx, dy]) => copy(dx * stroke, dy * stroke, palette.outline))}
      <Text numberOfLines={1} style={[base, { color: palette.fill }]}>
        {children}
      </Text>
    </View>
  );
}
