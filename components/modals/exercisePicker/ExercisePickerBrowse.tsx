import { Search } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { FilterTabs } from '@/components/FilterTabs';
import { OptionsSelector } from '@/components/OptionsSelector';
import { Button } from '@/components/theme/Button';
import { TextInput } from '@/components/theme/TextInput';
import { CreateExerciseButton } from '@/components/workout/CreateExerciseButton';
import { useTheme } from '@/hooks/useTheme';

import type { MuscleGroupFilter } from './exercisePickerModel';
import type { ExercisePicker } from './useExercisePicker';

type ExercisePickerBrowseProps = {
  picker: ExercisePicker;
  selectedId?: string;
  onSelect: (id: string) => void;
  tabsHeading?: string;
};

export function ExercisePickerBrowse({
  picker,
  selectedId,
  onSelect,
  tabsHeading,
}: ExercisePickerBrowseProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const renderList = () => {
    if (picker.isLoading && picker.options.length === 0) {
      return (
        <View className="items-center justify-center py-12">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
        </View>
      );
    }

    if (picker.options.length > 0) {
      return (
        <>
          <OptionsSelector
            title=""
            options={picker.options}
            selectedId={selectedId}
            onSelect={onSelect}
          />
          {picker.hasMore ? (
            <View className="py-4">
              <Button
                label={picker.isLoadingMore ? t('common.loading') : t('common.loadMore')}
                variant="outline"
                size="md"
                width="full"
                onPress={picker.loadMore}
                disabled={picker.isLoadingMore}
                loading={picker.isLoadingMore}
              />
            </View>
          ) : null}
        </>
      );
    }

    return (
      <View className="items-center justify-center py-12">
        <Text
          style={{
            fontSize: theme.typography.fontSize.base,
            color: theme.colors.text.secondary,
            textAlign: 'center',
          }}
        >
          {picker.emptyMessage}
        </Text>
      </View>
    );
  };

  return (
    <View className="gap-6">
      <View>
        {tabsHeading ? (
          <Text
            className="mb-4"
            style={{
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.secondary,
            }}
          >
            {tabsHeading}
          </Text>
        ) : null}
        <FilterTabs
          tabs={picker.muscleTabs}
          activeTab={picker.activeMuscle}
          onTabChange={(id) => picker.setActiveMuscle(id as MuscleGroupFilter)}
          showContainer={false}
          withCheckmark={true}
          scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.zero }}
        />
      </View>
      <TextInput
        label=""
        value={picker.searchQuery}
        onChangeText={picker.setSearchQuery}
        placeholder={picker.placeholderText}
        icon={<Search size={theme.iconSize.lg} color={theme.colors.text.tertiary} />}
      />
      <View className="gap-3">
        {renderList()}
        <CreateExerciseButton
          query={picker.searchQuery}
          exercises={picker.exercises}
          onPress={picker.setNewName}
        />
      </View>
    </View>
  );
}
