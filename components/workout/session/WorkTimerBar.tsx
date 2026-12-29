import { Hourglass } from 'lucide-react-native';
import { Chip } from 'platework/src/components/Chip';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import { useClockFormat } from './RestTimerBar';

export function WorkTimerBar({
  mode,
  seconds,
  remaining,
  onAdjust,
  onStart,
  onStop,
  onClose,
}: {
  mode: 'ready' | 'running';
  seconds: number;
  remaining: number;
  onAdjust: (direction: 1 | -1) => void;
  onStart: () => void;
  onStop: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const clock = useClockFormat();
  const running = mode === 'running';
  const fraction = running && seconds > 0 ? Math.min(1, remaining / seconds) : 0;

  return (
    <View className="border-t border-border-light bg-bg-card" testID="session-work-timer">
      {isPlated(theme.skin) ? (
        <SkinSurface tone="dark" plate="none" outline="regular" tier="rect" radius={0}>
          <View
            style={{
              height: 4,
              width: `${fraction * 100}%`,
              backgroundColor: theme.skin.tones.primary.fill,
            }}
          />
        </SkinSurface>
      ) : (
        <View className="h-1 w-full bg-bg-tint">
          <View
            className="bg-accent-primary"
            style={{ height: '100%', width: `${fraction * 100}%` }}
          />
        </View>
      )}
      <View className="flex-row flex-wrap items-center gap-3 px-4 py-2">
        <View
          className="min-h-12 min-w-0 shrink grow flex-row items-center gap-2"
          accessible
          accessibilityLabel={`${t('workTimer.label')} ${clock(remaining)}`}
        >
          <Hourglass
            size={theme.iconSize.md}
            color={running ? theme.colors.accent.primary : theme.colors.text.secondary}
          />
          <Text
            className={`min-w-0 shrink text-sm font-semibold ${running ? 'text-text-primary' : 'text-text-secondary'}`}
          >
            {t('workTimer.label')}
          </Text>
          <Text
            className={`shrink-0 text-xl font-bold tabular-nums ${running ? 'text-text-primary' : 'text-text-tertiary'}`}
            style={displayFont}
          >
            {clock(remaining)}
          </Text>
        </View>
        {running ? (
          <Chip
            variant="solid"
            role="button"
            label={t('workTimer.stop')}
            onPress={onStop}
            selected
          />
        ) : (
          <>
            <Chip
              variant="solid"
              role="button"
              label={t('workTimer.minus5')}
              onPress={() => onAdjust(-1)}
            />
            <Chip
              variant="solid"
              role="button"
              label={t('workTimer.plus5')}
              onPress={() => onAdjust(1)}
            />
            <Chip
              variant="solid"
              role="button"
              label={t('workTimer.start')}
              onPress={onStart}
              selected
            />
          </>
        )}
        <Chip variant="solid" role="button" label={t('workTimer.close')} onPress={onClose} />
      </View>
    </View>
  );
}
