import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, Path, Pattern, Rect } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { LAUNCH_ART, MEMPHIS_ART, type MemphisSurface } from '@/components/skin/memphisArt';
import { useTheme, useThemeMode } from '@/hooks/useTheme';
import { MEMPHIS_BACKGROUND_STRENGTH } from '@/theme.skin';
import { isPlated } from '@/utils/skin';

const TILE_SIZE = 96;
const ART_WIDTH = 360;
const ART_HEIGHT = 760;
const WRAPPED_COLUMNS = [-ART_WIDTH, 0, ART_WIDTH];

function grainPath(seed: number, count: number): string {
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  return Array.from({ length: count }, () => {
    const x = (next() * (TILE_SIZE - 1)).toFixed(1);
    const y = (next() * (TILE_SIZE - 1)).toFixed(1);
    return `M${x} ${y}h0.5`;
  }).join(' ');
}

const LIGHT_GRAIN = grainPath(19, 650);
const TINT_GRAIN = grainPath(73, 450);

type MemphisBackgroundProps = {
  surface?: MemphisSurface;
  repeat?: boolean;
};

export function MemphisBackground({ surface = 'screen', repeat = false }: MemphisBackgroundProps) {
  const { skin, colors } = useTheme();
  const mode = useThemeMode();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const grainId = `memphis-grain-${id}`;
  const artId = `memphis-art-${id}`;

  if (!isPlated(skin)) {
    return null;
  }

  const isDark = mode === 'dark';
  const palette = isDark
    ? {
        grainInk: colors.text.primary,
        grainInkOpacity: 0.1,
        grainTint: skin.tones.lilac.fill,
        grainTintOpacity: 0.15,
        line: skin.swatches.pink,
        lineOpacity: 0.24,
        outline: skin.swatches.yellow,
        outlineOpacity: 0.2,
        curve: skin.swatches.lightCyan,
        curveOpacity: 0.15,
        dots: skin.swatches.yellow,
        dotsOpacity: 0.23,
      }
    : {
        grainInk: colors.text.primary,
        grainInkOpacity: 0.08,
        grainTint: skin.swatches.purple,
        grainTintOpacity: 0.12,
        line: skin.swatches.pink,
        lineOpacity: 0.42,
        outline: skin.swatches.yellow,
        outlineOpacity: 0.55,
        curve: skin.swatches.blue,
        curveOpacity: 0.22,
        dots: skin.swatches.yellow,
        dotsOpacity: 0.6,
      };

  const shapes = repeat ? MEMPHIS_ART[0] : LAUNCH_ART[surface];
  const art = (
    <>
      <Path
        d={shapes.line}
        fill="none"
        stroke={palette.line}
        strokeWidth={2.5}
        strokeOpacity={palette.lineOpacity}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d={shapes.outline}
        fill="none"
        stroke={palette.outline}
        strokeWidth={2}
        strokeOpacity={palette.outlineOpacity}
        strokeLinejoin="round"
      />
      <Path
        d={shapes.curve}
        fill="none"
        stroke={palette.curve}
        strokeWidth={6}
        strokeOpacity={palette.curveOpacity}
      />
      <Path
        d={shapes.dots}
        fill="none"
        stroke={palette.dots}
        strokeWidth={2.4}
        strokeOpacity={palette.dotsOpacity}
        strokeLinecap="round"
      />
    </>
  );

  return (
    <View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { opacity: MEMPHIS_BACKGROUND_STRENGTH[mode] }]}
    >
      <Svg
        {...DECORATIVE_SVG_PROPS}
        pointerEvents="none"
        width="100%"
        height="100%"
        {...(repeat
          ? null
          : {
              viewBox: `0 0 ${ART_WIDTH} ${ART_HEIGHT}`,
              preserveAspectRatio: surface === 'sheet' ? 'xMidYMin slice' : 'xMidYMid slice',
            })}
      >
        <Defs>
          <Pattern id={grainId} width={TILE_SIZE} height={TILE_SIZE} patternUnits="userSpaceOnUse">
            <Path
              d={LIGHT_GRAIN}
              stroke={palette.grainInk}
              strokeWidth={0.65}
              strokeOpacity={palette.grainInkOpacity}
              strokeLinecap="round"
            />
            <Path
              d={TINT_GRAIN}
              stroke={palette.grainTint}
              strokeWidth={0.85}
              strokeOpacity={palette.grainTintOpacity}
              strokeLinecap="round"
            />
          </Pattern>
          {repeat ? (
            <Pattern id={artId} width={ART_WIDTH} height={ART_HEIGHT} patternUnits="userSpaceOnUse">
              {WRAPPED_COLUMNS.map((x) => (
                <G key={x} transform={`translate(${x} 0)`}>
                  {art}
                </G>
              ))}
            </Pattern>
          ) : null}
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${grainId})`} />
        {repeat ? <Rect width="100%" height="100%" fill={`url(#${artId})`} /> : art}
      </Svg>
    </View>
  );
}
