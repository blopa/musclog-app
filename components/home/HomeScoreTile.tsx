import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';
import { isPlated } from 'platework/src/theme/skin';
import { Pressable, Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';

export type HomeScoreReading =
  | { kind: 'score'; score: number; outOfLabel: string; bandLabel: string }
  | { kind: 'state'; label: string };

type HomeScoreTileProps = {
  label: string;
  title: string;
  reading: HomeScoreReading;
  tilt: number;
  onPress?: () => void;
  testID: string;
};

export function HomeScoreTile({
  label,
  title,
  reading,
  tilt,
  onPress,
  testID,
}: HomeScoreTileProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { formatInteger } = useFormatAppNumber();
  const skin = isPlated(theme.skin) ? theme.skin : undefined;

  const scored = reading.kind === 'score';
  const value = scored ? formatInteger(Math.round(reading.score)) : reading.label;
  const accessibilityLabel = scored
    ? `${title}: ${value} ${reading.outOfLabel}, ${reading.bandLabel}`
    : `${title}: ${value}`;
  const scoreInk = skin ? skin.tones.primary.ink : theme.colors.text.onAccent;
  const flatFill = scored ? theme.colors.accent.primary : theme.colors.background.tint;
  const angle = scored ? tilt : tilt / 3;

  const tile = (
    <View className="flex-row flex-wrap items-center justify-center gap-1.5 px-2.5 py-2">
      <Text
        className="mr-auto text-sm font-semibold text-text-primary"
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
      >
        {label}
      </Text>
      <View className={scored ? undefined : 'min-w-[80px] flex-1 items-center'}>
        <View className="max-w-full" style={{ transform: [{ rotate: `${angle}deg` }] }}>
          <SkinSurface
            tone={scored ? 'primary' : 'dark'}
            plate="sm"
            radius={theme.borderRadius.inner}
            faceClassName="items-center justify-center px-2"
            faceStyle={[
              { minHeight: theme.size['8'], minWidth: theme.size['10'] },
              skin
                ? undefined
                : { backgroundColor: flatFill, borderRadius: theme.borderRadius.inner },
            ]}
          >
            {scored ? (
              <Text
                className="pr-1 text-xl font-bold tabular-nums"
                maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
                style={[{ color: scoreInk }, displayFont]}
              >
                {value}
              </Text>
            ) : (
              <Text
                className="text-center text-xs font-semibold text-text-secondary"
                maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
              >
                {value}
              </Text>
            )}
          </SkinSurface>
        </View>
      </View>
    </View>
  );

  return onPress ? (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      className="active:opacity-70"
      onPress={onPress}
      testID={testID}
    >
      {tile}
    </Pressable>
  ) : (
    <View accessibilityLabel={accessibilityLabel} accessible testID={testID}>
      {tile}
    </View>
  );
}
