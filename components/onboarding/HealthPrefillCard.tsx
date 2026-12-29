import { ChevronRight, HeartPulse } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type HealthPrefillCardProps = {
  loading: boolean;
  note?: string | null;
  onPress: () => void;
};

/** Apple's copy says "Apple Health", never "HealthKit"; Android's says "Health Connect". */
const HEALTH_COPY = {
  apple: {
    titleKey: 'onboarding.quickBodyStats.health.titleApple',
    subtitleKey: 'onboarding.quickBodyStats.health.subtitleApple',
  },
  android: {
    titleKey: 'onboarding.quickBodyStats.health.titleAndroid',
    subtitleKey: 'onboarding.quickBodyStats.health.subtitleAndroid',
  },
} as const;

export const healthPlatformKey = (): 'apple' | 'android' =>
  Platform.OS === 'ios' ? 'apple' : 'android';

export function HealthPrefillCard({ loading, note, onPress }: HealthPrefillCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const platform = healthPlatformKey();

  return (
    <View className="gap-2">
      <Pressable
        onPress={onPress}
        disabled={loading}
        accessibilityRole="button"
        accessibilityState={{ busy: loading, disabled: loading }}
        testID="quick-health-prefill"
        className="flex-row items-center gap-3 rounded-control p-4 active:opacity-80"
        style={{
          backgroundColor: theme.colors.background.cardElevated,
          borderWidth: 1.5,
          borderColor: theme.colors.accent.primary,
        }}
      >
        <HeartPulse size={22} color={theme.colors.accent.primary} />
        <View className="min-w-0 flex-1">
          <Text
            className="font-semibold"
            style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.base }}
          >
            {t(HEALTH_COPY[platform].titleKey)}
          </Text>
          <Text
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.xs }}
          >
            {t(HEALTH_COPY[platform].subtitleKey)}
          </Text>
        </View>
        {loading ? (
          <ActivityIndicator color={theme.colors.accent.primary} />
        ) : (
          <ChevronIndicator
            compact
            icon={ChevronRight}
            size={18}
            color={theme.colors.text.secondary}
          />
        )}
      </Pressable>
      {note ? (
        <Text
          testID="quick-health-note"
          style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.xs }}
        >
          {note}
        </Text>
      ) : null}
    </View>
  );
}
