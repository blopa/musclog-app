import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import {
  type DataLogFilterState,
  DATE_RANGE_PRESETS,
  EMPTY_FILTERS,
  FILTER_SECTIONS,
  type FilterSection,
  getFavoritesOnly,
  getListField,
  getRange,
  RANGE_OPTIONS,
  setFavoritesOnly,
  setRange,
  toggleListValue,
} from '@/utils/dataLogFilters';

type DataLogFilterSheetProps = {
  visible: boolean;
  onClose: () => void;
  filters: DataLogFilterState;
  onApply: (filters: DataLogFilterState) => void;
};

type SectionProps = {
  section: FilterSection;
  draft: DataLogFilterState;
  onChange: (next: DataLogFilterState) => void;
};

function FilterSectionView({ section, draft, onChange }: SectionProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (section.kind === 'toggle') {
    return (
      <View className="flex-row flex-wrap gap-2">
        <Chip
          label={t(section.labelKey)}
          selected={getFavoritesOnly(draft)}
          role="checkbox"
          onPress={() => onChange(setFavoritesOnly(draft, !getFavoritesOnly(draft)))}
        />
      </View>
    );
  }

  const isRange = section.kind === 'range';
  const options = isRange ? RANGE_OPTIONS : section.options;
  const order = options.map((option) => option.id);
  const selected: readonly string[] = isRange
    ? [getRange(draft)]
    : getListField(draft, section.field);

  return (
    <View>
      <Text
        accessibilityRole="header"
        style={{
          fontSize: theme.typography.fontSize.xs,
          fontWeight: theme.typography.fontWeight.bold,
          color: theme.colors.text.secondary,
          marginBottom: theme.spacing.padding.base,
        }}
      >
        {t(section.titleKey)}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map((option) => (
          <Chip
            key={option.id}
            label={t(option.labelKey)}
            selected={selected.includes(option.id)}
            role={isRange ? 'radio' : 'checkbox'}
            onPress={() => {
              const preset = DATE_RANGE_PRESETS.find((candidate) => candidate === option.id);
              onChange(
                isRange && preset
                  ? setRange(draft, preset)
                  : toggleListValue(draft, section.field, option.id, order)
              );
            }}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * The filter sheet of a data-management list: sections from `FILTER_SECTIONS`, edited as a draft
 * and committed with Apply. Reset commits the empty filters and closes.
 */
export function DataLogFilterSheet({
  visible,
  onClose,
  filters,
  onApply,
}: DataLogFilterSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [draft, setDraft] = useKeyedState<DataLogFilterState>(
    (previous) => (visible ? filters : (previous?.value ?? filters)),
    [visible ? filters : undefined]
  );

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  const handleReset = () => {
    onApply(EMPTY_FILTERS[filters.variant]);
    onClose();
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={t('common.dataLogFilters.title')}
      maxHeight="80%"
      footer={
        <View
          style={{
            flexDirection: 'row',
            gap: theme.spacing.gap.base,
            paddingTop: theme.spacing.padding.md,
          }}
        >
          <Button
            label={t('common.dataLogFilters.reset')}
            variant="outline"
            width="flex-1"
            size="sm"
            onPress={handleReset}
          />
          <Button
            label={t('common.dataLogFilters.apply')}
            variant="gradientCta"
            width="flex-2"
            size="sm"
            onPress={handleApply}
          />
        </View>
      }
    >
      <View style={{ gap: theme.spacing.gap['2xl'] }}>
        {FILTER_SECTIONS[draft.variant].map((section) => (
          <FilterSectionView
            key={section.kind === 'toggle' ? section.field : section.titleKey}
            section={section}
            draft={draft}
            onChange={setDraft}
          />
        ))}
      </View>
    </BottomPopUp>
  );
}
