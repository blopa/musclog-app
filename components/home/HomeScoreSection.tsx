import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { isPlated } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { BalanceCallout } from '@/components/progress/balance/BalanceCallout';
import { getBandToneColor } from '@/components/progress/balance/bandToneColor';
import { PlatedBalanceAdviceRow } from '@/components/progress/balance/PlatedBalanceAdviceRow';
import { PlatedBalanceScoreRow } from '@/components/progress/balance/PlatedBalanceScoreRow';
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
  | { kind: 'state'; headline: string; detail: string };

type HomeScoreSectionProps = {
  title: string;
  icon: LucideIcon;
  reading: HomeScoreReading;
  tip?: ReactNode;
  onPress?: () => void;
  testID: string;
};

export function HomeScoreTip({ title, text }: { title: string; text: string }) {
  const theme = useTheme();

  return isPlated(theme.skin) ? (
    <PlatedBalanceAdviceRow title={title} text={text} />
  ) : (
    <BalanceCallout title={title} text={text} />
  );
}

function FlatScoreLead({ icon, reading }: Pick<HomeScoreSectionProps, 'icon' | 'reading'>) {
  const theme = useTheme();
  const cramped = useIsCramped();
  const { formatInteger } = useFormatAppNumber();

  if (reading.kind === 'score') {
    return (
      <View className="items-center" style={{ minWidth: theme.size['14'] }}>
        <Text className="text-4xl font-bold tabular-nums text-text-primary">
          {formatInteger(Math.round(reading.score))}
        </Text>
        <Text className="text-xs font-medium text-text-tertiary">{reading.outOfLabel}</Text>
      </View>
    );
  }

  return cramped ? null : (
    <IconBadge
      icon={icon}
      size={theme.size['14']}
      iconSize={theme.iconSize.lg}
      color={theme.colors.accent.primary}
      backgroundColor={theme.colors.background.tint}
    />
  );
}

function FlatScoreSection({ title, icon, reading, tip, onPress }: HomeScoreSectionProps) {
  const theme = useTheme();
  const cramped = useIsCramped();

  return (
    <View className="gap-3 p-4">
      <View className="flex-row items-center gap-3">
        <FlatScoreLead icon={icon} reading={reading} />

        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="text-xs font-semibold text-text-secondary">{title}</Text>
          {reading.kind === 'score' ? (
            <Text
              className="text-lg font-semibold"
              style={{ color: getBandToneColor(reading.band, theme) }}
            >
              {reading.bandLabel}
            </Text>
          ) : (
            <>
              <Text className="text-base font-semibold text-text-primary">{reading.headline}</Text>
              <Text className="text-xs leading-relaxed text-text-secondary">{reading.detail}</Text>
            </>
          )}
        </View>

        {onPress && !cramped ? (
          <ChevronRight size={theme.iconSize.md} color={theme.colors.text.tertiary} />
        ) : null}
      </View>
      {tip}
    </View>
  );
}

function PlatedScoreSection({ title, icon, reading, tip, onPress }: HomeScoreSectionProps) {
  const theme = useTheme();
  const cramped = useIsCramped();
  const displayFont = useDisplayFont();
  const { tones, outline } = usePlatedSkin();
  const { fill, ink } = tones.cyan;
  const rule = { borderTopWidth: outline.regular, borderTopColor: tones.dark.outline };

  return (
    <View>
      <View className="flex-row items-center gap-2 px-3 py-2" style={{ backgroundColor: fill }}>
        <Text
          accessibilityRole="header"
          className="min-w-0 flex-1 pr-1 text-base font-semibold"
          style={[{ color: ink }, displayFont]}
        >
          {title}
        </Text>
        {onPress ? <ChevronRight size={theme.iconSize.md} color={ink} strokeWidth={2.5} /> : null}
      </View>

      <View style={rule}>
        {reading.kind === 'score' ? (
          <PlatedBalanceScoreRow
            score={reading.score}
            outOfLabel={reading.outOfLabel}
            bandLabel={reading.bandLabel}
            bandColor={getBandToneColor(reading.band, theme)}
          />
        ) : (
          <View className="flex-row items-center gap-3 p-3">
            {cramped ? null : (
              <IconBadge
                icon={icon}
                tone="cyan"
                size={theme.size['14']}
                iconSize={theme.iconSize.lg}
                color={theme.colors.accent.primary}
                backgroundColor={theme.colors.background.tint}
              />
            )}
            <View className="min-w-0 flex-1 gap-0.5">
              <Text className="pr-1 text-base font-semibold text-text-primary" style={displayFont}>
                {reading.headline}
              </Text>
              <Text className="text-xs leading-relaxed text-text-secondary">{reading.detail}</Text>
            </View>
          </View>
        )}
      </View>

      {tip ? <View style={rule}>{tip}</View> : null}
    </View>
  );
}

export function HomeScoreSection(props: HomeScoreSectionProps) {
  const theme = useTheme();
  const Section = isPlated(theme.skin) ? PlatedScoreSection : FlatScoreSection;
  const section = <Section {...props} />;

  return props.onPress ? (
    <Pressable
      accessibilityRole="button"
      className="active:opacity-70"
      onPress={props.onPress}
      testID={props.testID}
    >
      {section}
    </Pressable>
  ) : (
    <View testID={props.testID}>{section}</View>
  );
}
