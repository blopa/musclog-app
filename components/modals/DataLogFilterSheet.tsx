import { Button } from 'platework/src/components/Button';
import { Chip } from 'platework/src/components/Chip';
import { ChipScroller } from 'platework/src/components/ChipScroller';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { useTheme } from '@/hooks/useTheme';
import {
  clearSelection,
  type DataLogFilterState,
  EMPTY_FILTERS,
  FILTER_SECTIONS,
  type FilterSection,
  pickOption,
  selectedIds,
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
  const chosen = selectedIds(draft, section.field);
  const isSingle = section.kind === 'single';

  const optionChips = section.options.map((option) => (
    <Chip
      key={option.id}
      label={t(option.labelKey)}
      selected={chosen.includes(option.id)}
      role={isSingle ? 'radio' : 'checkbox'}
      onPress={() => onChange(pickOption(draft, section, option.id))}
    />
  ));
  const chips = isSingle ? (
    <ChipScroller accessibilityRole="radiogroup">
      {[
        <Chip
          key="all"
          label={t(section.allLabelKey)}
          selected={chosen.length === 0}
          role="radio"
          onPress={() => onChange(clearSelection(draft, section.field))}
        />,
        ...optionChips,
      ]}
    </ChipScroller>
  ) : (
    <View className="flex-row flex-wrap gap-2">{optionChips}</View>
  );

  if (!section.titleKey) {
    return chips;
  }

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
      {chips}
    </View>
  );
}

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
            key={section.field}
            section={section}
            draft={draft}
            onChange={setDraft}
          />
        ))}
      </View>
    </BottomPopUp>
  );
}
