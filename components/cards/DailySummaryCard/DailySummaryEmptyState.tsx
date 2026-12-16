import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { Button } from '@/components/theme/Button';
import { useNeedsSetup } from '@/hooks/useNeedsSetup';
import { useTheme } from '@/hooks/useTheme';

interface DailySummaryEmptyStateProps {
  onSetGoals?: () => void;
}

export const DailySummaryEmptyState: FC<DailySummaryEmptyStateProps> = ({ onSetGoals }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const { needsSetup, finishSetup } = useNeedsSetup();

  return (
    <GenericCard variant="hero">
      <View className="relative z-10 flex h-full flex-col gap-4 p-5">
        <View className="flex-row items-center justify-between">
          <Text
            className="font-medium"
            style={{
              fontSize: theme.typography.fontSize.xs,
              color: theme.colors.colorfulCard.inkSecondary,
            }}
          >
            {t('dailySummaryCard.dailySummary')}
          </Text>
        </View>

        <View className="flex flex-1 flex-col items-center justify-center gap-4 py-1">
          <Text
            className="text-center text-sm font-medium"
            style={{ color: theme.colors.colorfulCard.inkSecondary }}
          >
            {needsSetup
              ? t('dailySummaryCard.finishSetupNote')
              : t('dailySummaryCard.setGoalsToTrack')}
          </Text>

          <Button
            label={needsSetup ? t('common.finishSetup') : t('dailySummaryCard.setGoals')}
            variant="accent"
            size="sm"
            width="full"
            onPress={needsSetup ? finishSetup : onSetGoals}
          />
        </View>
      </View>
    </GenericCard>
  );
};
