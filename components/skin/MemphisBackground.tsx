import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, Path, Pattern, Rect } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { useTheme, useThemeMode } from '@/hooks/useTheme';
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

export function MemphisBackground({ repeat = false }: { repeat?: boolean }) {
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
        zigzag: skin.swatches.pink,
        zigzagOpacity: 0.24,
        triangle: skin.swatches.yellow,
        triangleOpacity: 0.2,
        arc: skin.swatches.lightCyan,
        arcOpacity: 0.15,
        dots: skin.swatches.yellow,
        dotsOpacity: 0.23,
      }
    : {
        grainInk: colors.text.primary,
        grainInkOpacity: 0.08,
        grainTint: skin.swatches.purple,
        grainTintOpacity: 0.12,
        zigzag: skin.swatches.pink,
        zigzagOpacity: 0.42,
        triangle: skin.swatches.yellow,
        triangleOpacity: 0.55,
        arc: skin.swatches.blue,
        arcOpacity: 0.22,
        dots: skin.swatches.yellow,
        dotsOpacity: 0.6,
      };

  const art = (
    <>
      <Path
        d="M75 26l12 -13 14 8 12 -14 14 7 11 -12 M270 492l12 -13 14 8 12 -14"
        fill="none"
        stroke={palette.zigzag}
        strokeWidth={2.5}
        strokeOpacity={palette.zigzagOpacity}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M-12 312l38 8 -25 28z M22 682l29 8 -23 20z"
        fill="none"
        stroke={palette.triangle}
        strokeWidth={2}
        strokeOpacity={palette.triangleOpacity}
        strokeLinejoin="round"
      />
      <Path
        d="M300 177a70 70 0 0 1 70 -70 M294 663a84 84 0 0 1 84 -84"
        fill="none"
        stroke={palette.arc}
        strokeWidth={6}
        strokeOpacity={palette.arcOpacity}
      />
      <Path
        d="M304 56h0.5 M314 56h0.5 M324 56h0.5 M334 56h0.5 M344 56h0.5 M309 66h0.5 M319 66h0.5 M329 66h0.5 M339 66h0.5 M314 76h0.5 M324 76h0.5 M334 76h0.5 M319 86h0.5 M329 86h0.5 M324 96h0.5 M4 545h0.5 M14 545h0.5 M24 545h0.5 M9 555h0.5 M19 555h0.5 M14 565h0.5"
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
      style={StyleSheet.absoluteFill}
    >
      <Svg
        {...DECORATIVE_SVG_PROPS}
        pointerEvents="none"
        width="100%"
        height="100%"
        {...(repeat
          ? null
          : { viewBox: `0 0 ${ART_WIDTH} ${ART_HEIGHT}`, preserveAspectRatio: 'xMidYMid slice' })}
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
