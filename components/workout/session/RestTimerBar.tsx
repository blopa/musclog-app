import { ChevronDown, ChevronUp, Timer } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { Chip } from 'platework/src/components/Chip';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated } from 'platework/src/theme/skin';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { RestGame, useRestGameAvailable } from '@/components/workout/session/RestGame';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { hapticBeat, restPhase } from '@/utils/restTimer';
import { playRestBeat } from '@/utils/restTimerHaptics';

export function useClockFormat() {
  const { formatInteger } = useFormatAppNumber();
  return (totalSeconds: number) => {
    const seconds = Math.max(0, Math.round(totalSeconds));
    const minutes = formatInteger(Math.floor(seconds / 60), { useGrouping: false });
    const rest = formatInteger(seconds % 60, { useGrouping: false, minimumIntegerDigits: 2 });
    return `${minutes}:${rest}`;
  };
}

export function RestTimerBar({
  remaining,
  restId,
  total,
  defaultRest,
  expanded,
  onToggleExpanded,
  onStart,
  onStop,
  onAdjust,
  onOpenWorkTimer,
}: {
  remaining: number;
  restId: number;
  total: number;
  defaultRest: number;
  expanded: boolean;
  onToggleExpanded: () => void;
  onStart: () => void;
  onStop: () => void;
  onAdjust: (deltaSeconds: number) => void;
  onOpenWorkTimer?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const plated = isPlated(skin);
  const { restTimerHaptics, restHapticStrength, restHeadsUpSeconds } = useSettings();
  const clock = useClockFormat();
  const resting = remaining > 0;
  const showGame = useRestGameAvailable(resting);
  const phase = restPhase(remaining, total, restHeadsUpSeconds);
  const lastRemaining = useRef<number | null>(null);
  useEffect(() => {
    const previous = lastRemaining.current;
    const beat = hapticBeat(
      previous,
      remaining,
      total > restHeadsUpSeconds ? restHeadsUpSeconds : 0
    );
    lastRemaining.current = remaining;
    const ranOut = beat !== 'done' || (previous != null && previous <= 2);
    if (beat && ranOut && restTimerHaptics) {
      void playRestBeat(beat, restHapticStrength);
    }
  }, [remaining, total, restTimerHaptics, restHapticStrength, restHeadsUpSeconds]);

  const fraction = resting && total > 0 ? Math.min(1, remaining / total) : 0;
  const tone = phase === 'getReady' ? 'text-status-warning' : 'text-text-primary';
  const label = resting
    ? t(phase === 'getReady' ? 'trainingFlow.getReady' : 'trainingFlow.rest')
    : t('trainingFlow.restReady');

  return (
    <View className="border-t border-border-light bg-bg-card" testID="session-rest-timer">
      {plated ? (
        <SkinSurface tone="dark" plate="none" outline="regular" tier="rect" radius={0}>
          <View
            style={{
              height: 4,
              width: `${fraction * 100}%`,
              backgroundColor: skin.tones.primary.fill,
            }}
          />
        </SkinSurface>
      ) : (
        <View className="h-1 w-full bg-bg-tint">
          <View
            className={phase === 'getReady' ? 'bg-status-warning' : 'bg-accent-primary'}
            style={{ height: '100%', width: `${fraction * 100}%` }}
          />
        </View>
      )}
      <View className="flex-row flex-wrap items-center gap-3 px-4 py-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label} ${resting ? clock(remaining) : ''}`}
          accessibilityState={{ expanded }}
          onPress={onToggleExpanded}
          className="min-h-12 min-w-0 shrink grow flex-row items-center gap-2"
        >
          <Timer
            size={theme.iconSize.md}
            color={resting ? theme.colors.accent.primary : theme.colors.text.secondary}
          />
          <Text
            className={`min-w-0 shrink text-sm font-semibold ${resting ? tone : 'text-text-secondary'}`}
          >
            {label}
          </Text>
          <Text
            className={
              resting
                ? `shrink-0 text-xl font-bold tabular-nums ${tone}`
                : 'shrink-0 text-base font-medium tabular-nums text-text-tertiary'
            }
            style={plated ? [displayFont, { paddingRight: 4 }] : undefined}
          >
            {resting ? clock(remaining) : clock(defaultRest)}
          </Text>
          {expanded ? (
            <ChevronIndicator
              compact
              icon={ChevronDown}
              size={theme.iconSize.sm}
              color={theme.colors.text.tertiary}
            />
          ) : (
            <ChevronIndicator
              compact
              icon={ChevronUp}
              size={theme.iconSize.sm}
              color={theme.colors.text.tertiary}
            />
          )}
        </Pressable>
        {!resting && onOpenWorkTimer ? (
          <Chip
            variant="solid"
            role="button"
            label={t('workTimer.open')}
            onPress={onOpenWorkTimer}
          />
        ) : null}
        {expanded ? null : (
          <Chip
            variant="solid"
            role="button"
            label={t(resting ? 'trainingFlow.skipRest' : 'trainingFlow.startRest')}
            onPress={resting ? onStop : onStart}
          />
        )}
      </View>
      {expanded ? (
        <View className="items-center gap-4 px-4 pb-5 pt-2">
          {showGame ? (
            <RestGame key={restId} />
          ) : (
            <Text
              className={`font-bold tabular-nums ${tone}`}
              style={[
                { fontSize: theme.typography.fontSize['7xl'], lineHeight: 88 },
                plated ? [displayFont, { paddingRight: 4 }] : null,
              ]}
            >
              {clock(resting ? remaining : defaultRest)}
            </Text>
          )}
          <View className="flex-row flex-wrap justify-center gap-2">
            {resting ? (
              <>
                <Chip
                  variant="solid"
                  role="button"
                  label={t('trainingFlow.minus15')}
                  onPress={() => onAdjust(-15)}
                />
                <Chip
                  variant="solid"
                  role="button"
                  label={t('trainingFlow.plus15')}
                  onPress={() => onAdjust(15)}
                />
                <Chip
                  variant="solid"
                  role="button"
                  label={t('trainingFlow.skipRest')}
                  onPress={onStop}
                  selected
                />
              </>
            ) : (
              <Chip
                variant="solid"
                role="button"
                label={t('trainingFlow.startRest')}
                onPress={onStart}
                selected
              />
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}
