import { Quote } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type QuoteCalloutProps = {
  text: string;
};

export function QuoteCallout({ text }: QuoteCalloutProps) {
  const theme = useTheme();
  const infoInk = useSkinInk('info');

  if (!text.trim()) {
    return null;
  }

  if (isPlated(theme.skin)) {
    const ink = infoInk ?? theme.colors.text.primary;

    return (
      <SkinBox tone="info" className="px-5 py-4">
        <Quote size={18} color={ink} fill={ink} style={{ marginBottom: theme.spacing.margin.xs }} />
        <Text className="text-base font-semibold leading-6 text-text-primary">{text.trim()}</Text>
      </SkinBox>
    );
  }

  return (
    <View className="flex-row overflow-hidden rounded-tag">
      <View className="w-1" style={{ backgroundColor: theme.colors.accent.primary }} />
      <View className="flex-1 px-5 py-4" style={{ backgroundColor: theme.colors.background.ink5 }}>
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
