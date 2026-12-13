import { ChevronRight } from 'lucide-react-native';
import { Trans, useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { TextButton } from '@/components/theme/TextButton';
import { useAdjustmentMessage } from '@/components/workout/useAdjustmentMessage';
import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { GuidanceState } from '@/utils/progressionProjection';
import type { ProgressionRule } from '@/utils/progressionRuleSchema';
import type { SetAdjustment } from '@/utils/setAdjustment';
import { isPlated } from '@/utils/skin';

import { GUIDANCE_STATE_KEYS, PROGRESSION_METHOD_KEYS } from './sessionModel';

const BADGE_CLASSES: Record<GuidanceState, { surface: string; text: string }> = {
  rule: { surface: 'bg-accent-primary/10', text: 'text-accent-primary' },
  suggested: { surface: 'bg-accent-primary/10', text: 'text-accent-primary' },
  holding: { surface: 'bg-bg-tint', text: 'text-text-secondary' },
  learning: { surface: 'bg-bg-tint', text: 'text-text-secondary' },
  attention: { surface: 'bg-status-warning/10', text: 'text-status-warning' },
};

export function GuidanceBadgeLine({
  state,
  rule,
}: {
  state: GuidanceState;
  rule: ProgressionRule | null;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const badge = BADGE_CLASSES[state];
  const range =
    rule && 'repMin' in rule
      ? `${formatInteger(rule.repMin, { useGrouping: false })}\u2060–\u2060${formatInteger(rule.repMax, { useGrouping: false })}`
      : null;
  return (
    <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
      <View className={`rounded-tag px-2.5 py-1 ${badge.surface}`}>
        <Text className={`text-xs font-semibold ${badge.text}`}>
          {t(GUIDANCE_STATE_KEYS[state])}
        </Text>
      </View>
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
        <View className="flex-row items-center">
          <Text className="text-sm font-semibold text-accent-primary">
            {t('trainingFlow.actions.guidance')}
          </Text>
          <ChevronRight
            size={theme.iconSize.sm}
            color={isPlated(theme.skin) ? theme.skin.tones.cyan.ink : theme.colors.accent.primary}
          />
        </View>
      </Pressable>
      {hint ? (
        <Text className="text-sm leading-5 text-text-secondary" testID="set-adjustment-notice">
          {hint}
        </Text>
      ) : null}
      {canRevert && onRevert && plated ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRevert}
          testID="set-adjustment-revert"
          className="min-h-11 justify-center self-start active:opacity-70"
        >
          <Text className="text-sm font-semibold text-text-primary">
            {t('workoutSession.adjustment.usePlan')}
          </Text>
        </Pressable>
      ) : null}
      {canRevert && onRevert && !plated ? (
        <TextButton
          label={t('workoutSession.adjustment.usePlan')}
          onPress={onRevert}
          testID="set-adjustment-revert"
        />
      ) : null}
    </SkinBox>
  );
}
