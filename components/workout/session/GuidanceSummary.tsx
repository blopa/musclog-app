import { ChevronRight } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { TextButton } from 'platework/src/components/TextButton';
import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated, type ToneName } from 'platework/src/theme/skin';
import { Trans, useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useAdjustmentMessage } from '@/components/workout/useAdjustmentMessage';
import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { GuidanceState } from '@/utils/progressionProjection';
import type { ProgressionRule } from '@/utils/progressionRuleSchema';
import type { SetAdjustment } from '@/utils/setAdjustment';

import { GUIDANCE_STATE_KEYS, PROGRESSION_METHOD_KEYS } from './sessionModel';

const BADGE_CLASSES: Record<GuidanceState, { surface: string; text: string; tone: ToneName }> = {
  rule: { surface: 'bg-tint-primary', text: 'text-accent-primary', tone: 'primary' },
  suggested: { surface: 'bg-tint-primary', text: 'text-accent-primary', tone: 'primary' },
  holding: { surface: 'bg-bg-tint', text: 'text-text-secondary', tone: 'lilac' },
  learning: { surface: 'bg-bg-tint', text: 'text-text-secondary', tone: 'lilac' },
  attention: { surface: 'bg-tint-warning', text: 'text-status-warning', tone: 'orange' },
};

function GuidanceBadge({ state }: { state: GuidanceState }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const badge = BADGE_CLASSES[state];
  const label = t(GUIDANCE_STATE_KEYS[state]);

  if (isPlated(theme.skin)) {
    const { ink } = theme.skin.tones[badge.tone];

    return (
      <SkinSurface
        tone={badge.tone}
        plate="none"
        radius={theme.borderRadius.tag}
        faceClassName="px-2.5 py-1"
      >
        <Text className="text-xs font-semibold" style={{ color: ink }}>
          {label}
        </Text>
      </SkinSurface>
    );
  }

  return (
    <View className={`rounded-tag px-2.5 py-1 ${badge.surface}`}>
      <Text className={`text-xs font-semibold ${badge.text}`}>{label}</Text>
    </View>
  );
}

export function GuidanceBadgeLine({
  state,
  rule,
}: {
  state: GuidanceState;
  rule: ProgressionRule | null;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const range =
    rule && 'repMin' in rule
      ? `${formatInteger(rule.repMin, { useGrouping: false })}\u2060–\u2060${formatInteger(rule.repMax, { useGrouping: false })}`
      : null;
  return (
    <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
      <GuidanceBadge state={state} />
      <Text className="shrink text-sm font-semibold text-text-primary">
        {range ? (
          <Trans
            i18nKey="common.styledJoinDot"
            values={{ first: t(PROGRESSION_METHOD_KEYS[rule?.type ?? 'automatic']), second: range }}
            components={{
              first: <Text />,
              second: <Text className="font-normal text-text-secondary" />,
            }}
          />
        ) : (
          t(PROGRESSION_METHOD_KEYS[rule?.type ?? 'automatic'])
        )}
      </Text>
    </View>
  );
}

export function GuidanceSummary({
  state,
  rule,
  adjustment,
  units,
  onWhy,
  onRevert,
  canRevert = false,
  flat = false,
}: {
  state: GuidanceState;
  rule: ProgressionRule | null;
  adjustment?: SetAdjustment | null;
  units: Units;
  onWhy: () => void;
  onRevert?: () => void;
  canRevert?: boolean;
  flat?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const infoInk = useSkinInk('info', theme.colors.accent.primary);
  const message = useAdjustmentMessage(adjustment, units);
  const boxed = !flat || isPlated(theme.skin);
  let hint = message;
  if (!hint && rule) {
    hint = t('progression.followRule');
  } else if (!hint && state === 'learning') {
    hint = t('progression.learningHint');
  }

  return (
    <SkinBox
      nested={!plated}
      tone={plated ? 'info' : 'neutral'}
      className={
        boxed ? 'gap-2 rounded-control border border-border-light bg-bg-primary p-3' : 'gap-1'
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t(GUIDANCE_STATE_KEYS[state])}, ${t('trainingFlow.actions.guidance')}`}
        onPress={onWhy}
        className="min-h-11 flex-row items-center gap-2"
        testID="guidance-why"
      >
        <GuidanceBadgeLine state={state} rule={rule} />
        <View className="flex-row items-center gap-1">
          <Text className="text-sm font-semibold text-accent-primary">
            {t('trainingFlow.actions.guidance')}
          </Text>
          <ChevronIndicator compact icon={ChevronRight} size={theme.iconSize.sm} color={infoInk} />
        </View>
      </Pressable>
      {hint ? (
        <Text className="text-sm leading-5 text-text-secondary" testID="set-adjustment-notice">
          {hint}
        </Text>
      ) : null}
      {canRevert && onRevert ? (
        <TextButton
          label={t('workoutSession.adjustment.usePlan')}
          onPress={onRevert}
          tone={plated ? 'inherit' : 'accent'}
          testID="set-adjustment-revert"
        />
      ) : null}
    </SkinBox>
  );
}
