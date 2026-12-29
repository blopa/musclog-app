import { ChevronRight } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { DietBalanceDetailModal } from '@/components/progress/DietBalanceDetailModal';
import { DietSummaryFlat } from '@/components/progress/DietBalanceFlat';
import { platedDietSummaryRows } from '@/components/progress/DietBalancePlated';
import { tracksNutrition } from '@/constants/trackingFocus';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';

export function DietBalanceCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { showDietBalance, trackingFocus } = useSettings();
  const hidesIntake = useHidesIntake();
  const enabled = showDietBalance && !hidesIntake && tracksNutrition(trackingFocus);
  const { comparison, isLoading } = useDietQuality({ enabled });
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (!enabled || isLoading || !comparison) {
    return null;
  }

  const plated = isPlated(theme.skin);

  const detailsButton = (
    <SkinPressable
      tone="neutral"
      accessibilityRole="button"
      onPress={() => setDetailsOpen(true)}
      className="flex-row items-center gap-1 rounded-control bg-bg-tint px-2.5 py-1.5 active:opacity-70"
      testID="diet-balance-details-button"
    >
      <Text className="text-xs font-semibold text-text-primary">
        {t('dietBalance.viewDetails')}
      </Text>
      <ChevronRight size={14} color={theme.colors.text.secondary} />
    </SkinPressable>
  );

  return (
    <>
      <View style={{ marginBottom: 16 }}>
        {plated ? (
          <PlatedBandCard
            tone="cyan"
            title={t('dietBalance.title')}
            subtitle={t('dietBalance.lastSevenDays')}
            trailing={detailsButton}
            ruled
          >
            {platedDietSummaryRows(comparison.current, comparison.trend, 'card')}
          </PlatedBandCard>
        ) : (
          <GenericCard variant="flat">
            <View className="gap-4 p-4">
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <View className="min-w-0 flex-1">
                  <Text className="text-lg font-semibold text-text-primary">
                    {t('dietBalance.title')}
                  </Text>
                  <Text className="text-xs text-text-tertiary">
                    {t('dietBalance.lastSevenDays')}
                  </Text>
                </View>
                {detailsButton}
              </View>

              <DietSummaryFlat
                summary={comparison.current}
                trend={comparison.trend}
                placement="card"
              />
            </View>
          </GenericCard>
        )}
      </View>

      <DietBalanceDetailModal
        visible={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        comparison={comparison}
      />
    </>
  );
}
