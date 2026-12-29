import { Text, View } from 'react-native';

export function BalancePills({
  bandLabel,
  bandColor,
  note,
  roomy = false,
}: {
  bandLabel: string;
  bandColor: string;
  note?: string;
  roomy?: boolean;
}) {
  const pillClass = roomy
    ? 'rounded-tag bg-bg-tint px-2.5 py-1'
    : 'rounded-tag bg-bg-tint px-2 py-0.5';

  return (
    <View className="flex-row flex-wrap items-center gap-1.5">
      <View className={pillClass} style={{ borderWidth: 1, borderColor: bandColor }}>
        <Text className="text-xs font-semibold" style={{ color: bandColor }}>
          {bandLabel}
        </Text>
      </View>

      {note ? (
        <View className={pillClass}>
          <Text className="text-xs font-medium text-text-secondary">{note}</Text>
        </View>
      ) : null}
    </View>
  );
}
