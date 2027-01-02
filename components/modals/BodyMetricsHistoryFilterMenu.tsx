import { Button } from 'platework/src/components/Button';
import { ChipScroller } from 'platework/src/components/ChipScroller';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { useTheme } from '@/hooks/useTheme';

export type SortOrder = 'newestFirst' | 'oldestFirst';
export type TrendFilter = 'all' | 'increased' | 'decreased' | 'noChange';

export type BodyMetricsHistoryFilters = {
  sortOrder: SortOrder;
  trend: TrendFilter;
};

export const DEFAULT_FILTERS: BodyMetricsHistoryFilters = {
  sortOrder: 'newestFirst',
  trend: 'all',
};

type BodyMetricsHistoryFilterMenuProps = {
  visible: boolean;
  onClose: () => void;
  onApplyFilters: (filters: BodyMetricsHistoryFilters) => void;
  onClearFilters: () => void;
  initialFilters?: BodyMetricsHistoryFilters;
};

export function BodyMetricsHistoryFilterMenu({
  visible,
  onClose,
  onApplyFilters,
  onClearFilters,
  initialFilters,
}: BodyMetricsHistoryFilterMenuProps) {
  const theme = useTheme();
  const primaryInk = useSkinInk('primary');
  const { t } = useTranslation();

  const [sortOrder, setSortOrder] = useKeyedState<SortOrder>(
    (previous) => {
      if (previous === undefined) {
        return initialFilters?.sortOrder ?? DEFAULT_FILTERS.sortOrder;
      }

      if (visible && initialFilters) {
        return initialFilters.sortOrder;
      }

      return previous.value;
    },
    [visible ? initialFilters : undefined]
  );
  const [trend, setTrend] = useKeyedState<TrendFilter>(
    (previous) => {
      if (previous === undefined) {
        return initialFilters?.trend ?? DEFAULT_FILTERS.trend;
      }

      if (visible && initialFilters) {
        return initialFilters.trend;
      }

      return previous.value;
    },
    [visible ? initialFilters : undefined]
  );

  const sortOptions = useMemo(
    () => [
      {
        label: t('bodyMetrics.history.filters.sortOrder.newestFirst'),
        value: 'newestFirst',
      },
      {
        label: t('bodyMetrics.history.filters.sortOrder.oldestFirst'),
        value: 'oldestFirst',
      },
    ],
    [t]
  );

  const trendOptions: { id: TrendFilter; label: string }[] = useMemo(
    () => [
      { id: 'all', label: t('bodyMetrics.history.filters.trend.all') },
      { id: 'increased', label: t('bodyMetrics.history.filters.trend.increased') },
      { id: 'decreased', label: t('bodyMetrics.history.filters.trend.decreased') },
      { id: 'noChange', label: t('bodyMetrics.history.filters.trend.noChange') },
    ],
    [t]
  );

  const handleReset = () => {
    setSortOrder(DEFAULT_FILTERS.sortOrder);
    setTrend(DEFAULT_FILTERS.trend);
    onClearFilters();
  };

  const handleApply = () => {
    onApplyFilters({ sortOrder, trend });
    onClose();
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={t('bodyMetrics.history.filters.title')}
      maxHeight="60%"
      footer={
        <View
          style={{
            flexDirection: 'row',
            gap: theme.spacing.gap.base,
            paddingTop: theme.spacing.padding.md,
          }}
        >
          <Button
            label={t('bodyMetrics.history.filters.reset')}
            variant="outline"
            width="flex-1"
            size="sm"
            onPress={handleReset}
          />
          <Button
            label={t('bodyMetrics.history.filters.apply')}
            variant="gradientCta"
            width="flex-2"
            size="sm"
            onPress={handleApply}
          />
        </View>
      }
    >
      <View style={{ gap: theme.spacing.gap['2xl'] }}>
        <View
          style={{
            alignSelf: 'center',
            width: theme.size['12'],
            height: theme.spacing.padding['1half'],
            backgroundColor: theme.colors.text.tertiary,
            borderRadius: theme.borderRadius.full,
            marginTop: theme.spacing.padding.sm,
            marginBottom: -theme.spacing.gap.base,
          }}
        />

        <View>
          <Text
            style={{
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.secondary,
              marginBottom: theme.spacing.padding.base,
            }}
          >
            {t('bodyMetrics.history.filters.sortOrder.title')}
          </Text>
          <SegmentedControl
            options={sortOptions}
            value={sortOrder}
            onValueChange={(value) => setSortOrder(value as SortOrder)}
            variant="outline"
          />
        </View>

        <View>
          <Text
            style={{
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.secondary,
              marginBottom: theme.spacing.padding.base,
            }}
          >
            {t('bodyMetrics.history.filters.trend.title')}
          </Text>
          <ChipScroller>
            {trendOptions.map((option) => {
              const isSelected = trend === option.id;
              return (
                <SkinPressable
                  tone={isSelected ? 'primary' : 'neutral'}
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setTrend(option.id)}
                  className="flex-row items-center gap-2 rounded-full border px-4 py-2 active:scale-95"
                  style={{
                    backgroundColor: isSelected
                      ? theme.colors.tint.primary10
                      : theme.colors.background.card,
                    borderWidth: theme.borderWidth.thin,
                    borderColor: isSelected
                      ? theme.colors.tint.primary30
                      : theme.colors.border.light,
                  }}
                >
                  <Text
                    style={{
                      fontSize: theme.typography.fontSize.sm,
                      fontWeight: isSelected
                        ? theme.typography.fontWeight.semibold
                        : theme.typography.fontWeight.medium,
                      color: isSelected
                        ? (primaryInk ?? theme.colors.accent.primary)
                        : theme.colors.text.secondary,
                    }}
                  >
                    {option.label}
                  </Text>
                </SkinPressable>
              );
            })}
          </ChipScroller>
        </View>
      </View>
    </BottomPopUp>
  );
}
