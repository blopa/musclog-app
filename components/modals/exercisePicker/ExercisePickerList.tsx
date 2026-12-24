import { Search } from 'lucide-react-native';
import { type ReactNode, useCallback } from 'react';
import { ActivityIndicator, FlatList, type ListRenderItem, Text, View } from 'react-native';

import { FilterTabs } from '@/components/FilterTabs';
import type { FullScreenScroller } from '@/components/modals/FullScreenModal';
import { renderKeyboardAwareListScroll } from '@/components/modals/keyboardAwareListScroll';
import { OptionsSelectorItem } from '@/components/OptionsSelector';
import { TextInput } from '@/components/theme/TextInput';
import { CreateExerciseButton } from '@/components/workout/CreateExerciseButton';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';

import type { ExercisePicker, ExercisePickerOption } from './useExercisePicker';

type ExercisePickerListProps = {
  scroller: FullScreenScroller;
  picker: ExercisePicker;
  selectedId?: string;
  onSelect: (id: string) => void;
  tabsHeading?: string;
  intro?: ReactNode;
  selection?: ReactNode;
  outro?: ReactNode;
  inset?: number;
};

const NO_OPTIONS: ExercisePickerOption[] = [];

const optionKey = (option: ExercisePickerOption) => option.id;

export function ExercisePickerList({
  scroller,
  picker,
  selectedId,
  onSelect,
  tabsHeading,
  intro,
  selection,
  outro,
  inset,
}: ExercisePickerListProps) {
  const theme = useTheme();
  const isChoosing = !selection;

  const renderItem = useCallback<ListRenderItem<ExercisePickerOption>>(
    ({ item, index }) => (
      <OptionsSelectorItem
        option={item}
        index={index}
        isSelected={selectedId === item.id}
        onSelect={onSelect}
      />
    ),
    [selectedId, onSelect]
  );

  const renderSeparator = useCallback(
    () => <View style={{ height: theme.spacing.gap.md }} />,
    [theme.spacing.gap.md]
  );

  const handleEndReached = () => {
    if (isChoosing && picker.hasMore) {
      inBackground(Promise.resolve(picker.loadMore()), 'ExercisePickerList.loadMore');
    }
  };

  const listHeader = (
    <View className="gap-4">
      {intro}
      {selection ?? (
        <View className="mb-6 gap-6">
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
              tabs={picker.tabs}
              activeTab={picker.activeTab}
              onTabChange={picker.setActiveTab}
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
        </View>
      )}
    </View>
  );

  const emptyState = picker.isLoading ? (
    <View className="items-center justify-center py-12">
      <ActivityIndicator size="large" color={theme.colors.accent.primary} />
    </View>
  ) : (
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

  const listFooter = (
    <View className="pb-6">
      {isChoosing ? (
        <View className="mt-3 gap-3">
          {picker.isLoadingMore ? (
            <ActivityIndicator size="small" color={theme.colors.accent.primary} />
          ) : null}
          <CreateExerciseButton
            query={picker.searchQuery}
            exercises={picker.exercises}
            onPress={picker.setNewName}
          />
        </View>
      ) : null}
      {outro}
    </View>
  );

  return (
    <FlatList
      {...scroller}
      data={isChoosing ? picker.options : NO_OPTIONS}
      extraData={selectedId}
      keyExtractor={optionKey}
      renderItem={renderItem}
      renderScrollComponent={renderKeyboardAwareListScroll}
      ItemSeparatorComponent={renderSeparator}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={isChoosing ? emptyState : undefined}
      ListFooterComponent={listFooter}
      onEndReached={handleEndReached}
      onEndReachedThreshold={0.5}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        ...scroller.contentContainerStyle,
        paddingHorizontal: inset ?? theme.spacing.padding.base,
        paddingTop: inset ?? theme.spacing.padding.base,
      }}
    />
  );
}
