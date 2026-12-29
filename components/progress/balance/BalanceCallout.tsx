import { Text, View } from 'react-native';

export function BalanceCallout({ title, text }: { title: string; text: string }) {
  return (
    <View className="gap-0.5 rounded-control bg-bg-tint p-3">
      <Text className="text-xs font-semibold text-text-primary">{title}</Text>
      <Text className="text-xs leading-relaxed text-text-secondary">{text}</Text>
    </View>
  );
}
