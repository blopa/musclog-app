import type { LucideIcon } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { FlexRules } from 'platework/src/skin/FlexRules';
import { SkinReadout } from 'platework/src/skin/SkinReadout';
import { isPlated } from 'platework/src/theme/skin';
import { Pressable, Text, View } from 'react-native';

import { getBandToneColor } from '@/components/progress/balance/bandToneColor';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { DietQualityBand } from '@/utils/dietQuality/types';
import type { TrainingBalanceBand } from '@/utils/trainingBalance/types';

export type HomeScoreReading =
  | {
      kind: 'score';
      score: number;
      outOfLabel: string;
      band: TrainingBalanceBand | DietQualityBand;
      bandLabel: string;
    }
  | { kind: 'state'; label: string };

type HomeScoreRowProps = {
  label: string;
  title: string;
  icon: LucideIcon;
  reading: HomeScoreReading;
  onPress?: () => void;
  testID: string;
};

export function HomeScoreRow({
  label,
  title,
  icon: Icon,
  reading,
  onPress,
  testID,
}: HomeScoreRowProps) {
  const theme = useTheme();
  const cramped = useIsCramped();
  const displayFont = useDisplayFont();
  const { formatInteger } = useFormatAppNumber();
  const plated = isPlated(theme.skin);

  const score = reading.kind === 'score' ? formatInteger(Math.round(reading.score)) : null;
  const status = reading.kind === 'score' ? reading.bandLabel : reading.label;
  const accessibilityLabel =
    reading.kind === 'score'
      ? `${title}: ${score} ${reading.outOfLabel}, ${status}`
      : `${title}: ${status}`;

  const line = (
    <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-x-2">
      <Text className="text-sm font-semibold text-text-primary">{label}</Text>
      <View className="grow basis-[140px] flex-row items-center justify-end gap-2">
        <Text
          className="min-w-0 flex-1 text-right text-xs font-semibold"
          style={{
            color:
              reading.kind === 'score'
                ? getBandToneColor(reading.band, theme)
                : theme.colors.text.secondary,
          }}
        >
          {status}
        </Text>
        {score === null ? null : (
          <Text
            className="min-w-[24px] pr-1 text-right text-base font-semibold tabular-nums text-text-primary"
            style={displayFont}
          >
            {score}
          </Text>
        )}
      </View>
    </View>
  );

  const row = (
    <FlexRules mode="strict">
      <View className={`flex-row items-center gap-2 px-3 ${plated ? 'py-1' : 'py-1.5'}`}>
        {cramped ? null : <Icon size={theme.iconSize.sm} color={theme.colors.text.tertiary} />}
        {plated ? (
          <SkinReadout className="min-w-0 flex-1 flex-row px-2 py-1">{line}</SkinReadout>
        ) : (
          line
        )}
      </View>
    </FlexRules>
  );

  return onPress ? (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      className="active:opacity-70"
      onPress={onPress}
      testID={testID}
    >
      {row}
    </Pressable>
  ) : (
    <View accessibilityLabel={accessibilityLabel} accessible testID={testID}>
      {row}
    </View>
  );
}
