import { Annoyed, Frown, Laugh, type LucideIcon, Meh, Smile } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { Slider } from 'platework/src/components/Slider';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { isCrampedLayout } from 'platework/src/utils/crampedLayout';
import { fitLineFontSize, lineHeightFor } from 'platework/src/utils/fitText';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type MoodSelectorCardProps = {
  disabled?: boolean;
  value: number;
  onChange: (value: number) => void;
  variant?: 'default' | 'enhanced';
  compact?: boolean;
};

const MOOD_ICONS: LucideIcon[] = [Frown, Annoyed, Meh, Smile, Laugh];

export function showMoodCaptions(windowWidth: number, fontScale: number): boolean {
  return !isCrampedLayout(windowWidth, fontScale);
}

export function MoodSelectorCard({
  value,
  onChange,
  variant = 'default',
  disabled = false,
  compact = false,
}: MoodSelectorCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width, fontScale } = useWindowDimensions();
  const showCaptions = showMoodCaptions(width, fontScale);
  // Only the compact Home prompt opts in; keep the larger form and Cycle sheet as they were.
  const platedSkin = compact && isPlated(theme.skin) ? theme.skin : undefined;
  const { width: optionsWidth, onLayout: onOptionsLayout } = useMeasuredWidth();
  const captionRoom =
    optionsWidth === null
      ? null
      : Math.max(
          1,
          platedSkin
            ? (optionsWidth - 6 * 4) / 5 - 4 - platedSkin.plateOffset.sm
            : (optionsWidth - 8) / 5
        );
  const captionSize = theme.typography.fontSize.xs;
  const captionStyle = (label: string) => ({
    fontSize: fitLineFontSize(label, captionRoom, {
      maxSize: captionSize,
      minSize: Math.ceil(captionSize * 0.7),
      fontScale,
    }),
    lineHeight: lineHeightFor(captionSize, 4 / 3),
  });
  const selectionLabel =
    value < 0 ? t('cycle.personalize.moodUnlogged') : t(`bodyMetrics.addEntry.moods.${value}`);

  return (
    <GenericCard variant="flat">
      <View className={compact ? 'px-3 py-2.5' : 'p-4'}>
        <View
          className={`${compact ? 'mb-2' : 'mb-6'} flex-row items-center justify-between gap-2`}
        >
          <View className="flex-1 flex-row items-center gap-3" style={{ minWidth: 0 }}>
            <Text className="flex-1 text-xs font-semibold text-text-secondary">
              {t('bodyMetrics.addEntry.moodQuestion')}
            </Text>
          </View>
          {platedSkin ? (
            <Text className="text-xs font-semibold text-text-secondary" numberOfLines={1}>
              {selectionLabel}
            </Text>
          ) : (
            <View
              className="flex-shrink-0 rounded-tag px-2 py-0.5"
              style={{ backgroundColor: theme.colors.tint.primary10 }}
            >
              <Text className="text-xs font-semibold text-accent-primary" numberOfLines={1}>
                {selectionLabel}
              </Text>
            </View>
          )}
        </View>

        <View className={platedSkin ? 'relative' : 'relative px-2'}>
          {variant === 'enhanced' ? (
            <Slider
              accessibilityLabel={t('bodyMetrics.addEntry.moodQuestion')}
              value={value}
              min={0}
              max={4}
              step={1}
              onChange={onChange}
              variant="solid"
              trackColor={theme.colors.background.cardElevated}
              solidColor={theme.colors.accent.primary}
              thumbColor={theme.colors.accent.primary}
              useGradient={false}
            />
          ) : null}

          <View
            className={`flex-row ${platedSkin ? 'items-stretch gap-1.5' : 'justify-between px-1'} ${variant === 'enhanced' ? 'mt-4' : ''}`}
            onLayout={showCaptions ? onOptionsLayout : undefined}
            accessibilityRole={platedSkin ? 'radiogroup' : undefined}
            accessibilityLabel={platedSkin ? t('bodyMetrics.addEntry.moodQuestion') : undefined}
          >
            {[0, 1, 2, 3, 4].map((moodValue) => {
              const isSelected = value === moodValue;
              const MoodIcon = MOOD_ICONS[moodValue];
              const label = t(`bodyMetrics.addEntry.moods.${moodValue}`);

              if (platedSkin) {
                const tone = platedSkin.tones[isSelected ? 'primary' : 'dark'];

                return (
                  <SkinPressable
                    key={moodValue}
                    tone={isSelected ? 'primary' : 'neutral'}
                    className="min-w-0 flex-1 items-center justify-center gap-0.5 px-0.5 py-1"
                    style={{ minHeight: 44 }}
                    disabled={disabled}
                    onPress={() => onChange(moodValue)}
                    accessibilityRole="radio"
                    accessibilityLabel={label}
                    accessibilityState={{ checked: isSelected, disabled }}
                    aria-checked={isSelected}
                    aria-disabled={disabled}
                  >
                    <MoodIcon size={theme.iconSize.md} color={tone.ink} strokeWidth={2.25} />
                    {showCaptions ? (
                      <Text
                        className="w-full text-center text-xs font-semibold"
                        style={[captionStyle(label), { color: tone.ink }]}
                        numberOfLines={1}
                      >
                        {label}
                      </Text>
                    ) : null}
                  </SkinPressable>
                );
              }

              return (
                <Pressable
                  key={moodValue}
                  disabled={disabled}
                  onPress={() => onChange(moodValue)}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: isSelected, disabled }}
                  className={`min-w-0 flex-1 flex-col items-center ${compact ? 'gap-0.5' : 'gap-1'}`}
                >
                  <MoodIcon
                    size={compact ? theme.iconSize.lg : theme.iconSize.xl}
                    color={isSelected ? theme.colors.accent.primary : theme.colors.text.tertiary}
                    strokeWidth={isSelected ? 2.5 : 2}
                  />
                  {showCaptions ? (
                    <Text
                      className={`w-full text-center text-xs font-semibold ${
                        isSelected ? 'text-accent-primary' : 'text-text-tertiary'
                      }`}
                      style={[captionStyle(label), { opacity: isSelected ? 1 : 0.4 }]}
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </GenericCard>
  );
}
