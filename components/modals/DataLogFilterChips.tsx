import { SlidersHorizontal, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinPressable } from '@/components/skin/SkinBox';
import { Chip } from '@/components/theme/Chip';
import { useTheme } from '@/hooks/useTheme';
import {
  countActiveFilters,
  type DataLogFilterState,
  describeFilters,
} from '@/utils/dataLogFilters';

type DataLogFilterButtonProps = {
  filters: DataLogFilterState;
  onPress: () => void;
};

/** The button beside the search box; a count badge says how many filters are on. */
export function DataLogFilterButton({ filters, onPress }: DataLogFilterButtonProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const count = countActiveFilters(filters);

  return (
    <SkinPressable
      accessibilityRole="button"
      accessibilityLabel={
        count > 0 ? t('common.dataLogFilters.buttonActive', { count }) : t('common.a11y.filter')
      }
      className="h-12 w-12 items-center justify-center border"
      style={{
        backgroundColor: theme.colors.background.card,
        borderColor: count > 0 ? theme.colors.accent.primary : theme.colors.background.ink5,
        borderRadius: theme.borderRadius.md,
      }}
      onPress={onPress}
    >
      <SlidersHorizontal size={theme.iconSize.sm} color={theme.colors.text.primary} />
      {count > 0 ? (
        <View
          className="absolute -right-1 -top-1 min-w-5 items-center justify-center rounded-full px-1"
          style={{ backgroundColor: theme.colors.accent.primary }}
        >
          <Text
            className="text-xs font-bold"
            style={{ color: theme.colors.text.onAccent }}
            accessible={false}
          >
            {count}
          </Text>
        </View>
      ) : null}
    </SkinPressable>
  );
}

type DataLogFilterChipsProps = {
  filters: DataLogFilterState;
  onChange: (filters: DataLogFilterState) => void;
};

/** One removable chip per active filter value, wrapping onto as many rows as it needs. */
export function DataLogFilterChips({ filters, onChange }: DataLogFilterChipsProps) {
  const { t } = useTranslation();
  const chips = describeFilters(filters);

  if (chips.length === 0) {
    return null;
  }

  return (
    <View className="flex-row flex-wrap gap-2">
      {chips.map((chip) => {
        const label = t(chip.labelKey);

        return (
          <Chip
            key={chip.key}
            label={label}
            icon={X}
            role="button"
            variant="solid"
            accessibilityLabel={t('common.dataLogFilters.removeFilter', { filter: label })}
            onPress={() => onChange(chip.without)}
          />
        );
      })}
    </View>
  );
}
