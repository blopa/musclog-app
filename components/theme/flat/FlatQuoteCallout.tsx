import { Quote } from 'lucide-react-native';
import type { QuoteCalloutProps } from 'platework/src/components/QuoteCallout';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Text, View } from 'react-native';

export function FlatQuoteCallout({ text, className, style }: QuoteCalloutProps) {
  const theme = useTheme();

  if (!text.trim()) {
    return null;
  }

  return (
    <View className={`flex-row overflow-hidden rounded-tag ${className ?? ''}`} style={style}>
      <View className="w-1" style={{ backgroundColor: theme.colors.accent.primary }} />
      <View className="flex-1 px-5 py-4" style={{ backgroundColor: theme.colors.background.tint }}>
        <Quote
          size={18}
          color={theme.colors.accent.primary}
          fill={theme.colors.accent.primary}
          style={{ opacity: 0.55, marginBottom: theme.spacing.margin.xs }}
        />
        <Text
          className="text-base font-semibold leading-6"
          style={{ color: theme.colors.text.primary }}
        >
          {text.trim()}
        </Text>
      </View>
    </View>
  );
}
