import { Check, CheckCircle2, Circle, Minus } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { PlatedOptionCard, PlatedOptionIndicator } from '@/components/skin/PlatedOptionRow';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

export type AiChoicePoint = {
  text: string;
  kind: 'plus' | 'minus';
};

type AiChoiceCardProps = {
  title: string;
  badge?: string;
  price?: string;
  points: readonly AiChoicePoint[];
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
  index?: number;
};

export function AiChoiceCard({
  title,
  badge,
  price,
  points,
  selected,
  onPress,
  disabled,
  testID,
  index = 0,
}: AiChoiceCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const RadioIcon = selected ? CheckCircle2 : Circle;

  if (isPlated(theme.skin)) {
    return (
      <PlatedOptionCard
        index={index}
        selected={selected}
        still={disabled}
        disabled={disabled}
        accessibilityRole="radio"
        accessibilityLabel={[title, price].filter(Boolean).join(', ')}
        accessibilityState={{ checked: selected, disabled }}
        aria-checked={selected}
        aria-disabled={disabled}
        testID={testID}
        onPress={onPress}
      >
        {({ ink, inkSoft }) => (
          <>
            <View className="min-w-0 flex-1 gap-2">
              <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
                <Text className="text-lg font-bold" style={[displayFont, { color: ink }]}>
                  {title}
                </Text>
                {badge ? (
                  <Text className="text-xs font-semibold" style={{ color: ink }}>
                    {badge}
                  </Text>
                ) : null}
              </View>
              {price ? (
                <Text className="text-sm font-semibold tabular-nums" style={{ color: ink }}>
                  {price}
                </Text>
              ) : null}
              {points.map((point) => {
                const PointIcon = point.kind === 'plus' ? Check : Minus;

                return (
                  <View key={point.text} className="flex-row items-start gap-2">
                    <View className="shrink-0 pt-0.5">
                      <PointIcon size={16} color={inkSoft} />
                    </View>
                    <Text className="min-w-0 flex-1 text-sm" style={{ color: inkSoft }}>
                      {point.text}
                    </Text>
                  </View>
                );
              })}
            </View>
            <View className="shrink-0">
              <PlatedOptionIndicator selected={selected} round />
            </View>
          </>
        )}
      </PlatedOptionCard>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={[title, price].filter(Boolean).join(', ')}
      accessibilityState={{ checked: selected, disabled }}
      // react-native-web does not map accessibilityState to aria-checked; web needs both.
      aria-checked={selected}
      aria-disabled={disabled}
      testID={testID}
    >
      {({ pressed }) => (
        <View
          className="gap-3 rounded-card p-4"
          style={{
            backgroundColor: selected
              ? theme.colors.accent.primary10
              : theme.colors.background.card,
            borderWidth: 2,
            borderColor: selected ? theme.colors.accent.primary : theme.colors.border.light,
            opacity: pressed ? 0.85 : 1,
          }}
        >
          <View className="flex-row items-start gap-3">
            <View className="min-w-0 flex-1 gap-1">
              <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
                <Text
                  className="font-bold"
                  style={{
                    color: theme.colors.text.primary,
                    fontSize: theme.typography.fontSize.lg,
                  }}
                >
                  {title}
                </Text>
                {badge ? (
                  <View
                    className="rounded-tag px-2 py-0.5"
                    style={{ backgroundColor: theme.colors.accent.primary20 }}
                  >
                    <Text
                      className="font-semibold"
                      style={{
                        color: theme.colors.accent.primary,
                        fontSize: theme.typography.fontSize.xs,
                      }}
                    >
                      {badge}
                    </Text>
                  </View>
                ) : null}
              </View>
              {price ? (
                <Text
                  className="font-semibold tabular-nums"
                  style={{
                    color: theme.colors.text.primary,
                    fontSize: theme.typography.fontSize.sm,
                  }}
                >
                  {price}
                </Text>
              ) : null}
            </View>
            <View className="shrink-0 pt-0.5">
              <RadioIcon
                size={24}
                color={selected ? theme.colors.accent.primary : theme.colors.text.tertiary}
              />
            </View>
          </View>
          <View className="gap-2">
            {points.map((point) => {
              const PointIcon = point.kind === 'plus' ? Check : Minus;

              return (
                <View key={point.text} className="flex-row items-start gap-2">
                  <View className="shrink-0 pt-0.5">
                    <PointIcon
                      size={16}
                      color={
                        point.kind === 'plus'
                          ? theme.colors.accent.primary
                          : theme.colors.text.tertiary
                      }
                    />
                  </View>
                  <Text
                    className="min-w-0 flex-1"
                    style={{
                      color: theme.colors.text.secondary,
                      fontSize: theme.typography.fontSize.sm,
                      lineHeight: theme.typography.fontSize.sm * 1.4,
                    }}
                  >
                    {point.text}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </Pressable>
  );
}
