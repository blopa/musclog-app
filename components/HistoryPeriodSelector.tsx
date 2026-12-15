import { Pressable, Text, View } from 'react-native';

import { useSkinInk } from '@/components/skin/SkinBox';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { HISTORY_PERIODS, type HistoryPeriod } from '@/utils/historyPeriod';
import { isPlated } from '@/utils/skin';

type HistoryPeriodSelectorProps = {
  value: HistoryPeriod;
  onChange: (period: HistoryPeriod) => void;
  periods?: readonly HistoryPeriod[];
};

export function HistoryPeriodSelector({
  value,
  onChange,
  periods = HISTORY_PERIODS,
}: HistoryPeriodSelectorProps) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const primaryInk = useSkinInk('primary');

  if (plated) {
    return (
      <SkinSurface
        tone="dark"
        plate="none"
        outline="regular"
        tier="rect"
        radius={theme.borderRadius.control}
        faceStyle={{
          flexDirection: 'row',
          alignItems: 'center',
          padding: theme.spacing.padding.xs,
          gap: theme.spacing.gap.xs,
        }}
      >
        {periods.map((period) => {
          const isSelected = value === period;

          return (
            <Pressable
              key={period}
              accessibilityRole="radio"
              accessibilityLabel={period}
              accessibilityState={{ selected: isSelected, checked: isSelected }}
              onPress={() => onChange(period)}
            >
              {isSelected ? (
                <SkinSurface
                  tone="primary"
                  plate="sm"
                  tier="rect"
                  radius={theme.borderRadius.inner}
                  faceClassName="px-2.5 py-1"
                >
                  <Text
                    className="text-[10px] font-bold"
                    style={[displayFont, primaryInk ? { color: primaryInk } : undefined]}
                  >
                    {period}
                  </Text>
                </SkinSurface>
              ) : (
                <View className="px-2.5 py-1">
                  <Text className="text-[10px] font-bold text-text-secondary" style={displayFont}>
                    {period}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </SkinSurface>
    );
  }

  return (
    <View
      className="shrink-0 flex-row rounded-control p-1"
      style={{ backgroundColor: theme.colors.background.raised50 }}
    >
      {periods.map((period) => {
        const isSelected = value === period;

        return (
          <Pressable
            key={period}
            accessibilityRole="radio"
            accessibilityLabel={period}
            accessibilityState={{ selected: isSelected, checked: isSelected }}
            onPress={() => onChange(period)}
            className="rounded-inner px-3 py-1"
            style={isSelected ? { backgroundColor: theme.colors.accent.primary10 } : undefined}
          >
            <Text
              className={`text-[10px] font-bold ${
                isSelected ? 'text-accent-primary' : 'text-text-tertiary'
              }`}
            >
              {period}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
