import { ChevronRight } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export type BalanceDetailsAction = {
  label: string;
  testID: string;
  onPress: () => void;
};

function BalanceDetailsButton({ label, testID, onPress }: BalanceDetailsAction) {
  const theme = useTheme();

  return (
    <SkinPressable
      tone="neutral"
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-1 rounded-control bg-bg-tint px-2.5 py-1.5 active:opacity-70"
      testID={testID}
    >
      <Text className="text-xs font-semibold text-text-primary">{label}</Text>
      <ChevronRight size={14} color={theme.colors.text.secondary} />
    </SkinPressable>
  );
}

export function BalanceCard({
  title,
  subtitle,
  details,
  platedRows,
  children,
}: {
  title: string;
  subtitle?: string;
  details?: BalanceDetailsAction;
  platedRows: ReactNode;
  children: ReactNode;
}) {
  const theme = useTheme();
  const detailsButton = details ? <BalanceDetailsButton {...details} /> : undefined;

  return (
    <View style={{ marginBottom: 16 }}>
      {isPlated(theme.skin) ? (
        <PlatedBandCard
          tone="cyan"
          title={title}
          subtitle={subtitle}
          trailing={detailsButton}
          ruled
        >
          {platedRows}
        </PlatedBandCard>
      ) : (
        <GenericCard variant="flat">
          <View className="gap-4 p-4">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <View className="min-w-0 flex-1">
                <Text className="text-lg font-semibold text-text-primary">{title}</Text>
                {subtitle ? <Text className="text-xs text-text-tertiary">{subtitle}</Text> : null}
              </View>
              {detailsButton}
            </View>

            {children}
          </View>
        </GenericCard>
      )}
    </View>
  );
}
