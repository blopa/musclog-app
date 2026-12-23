import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { fn } from 'storybook/test';

import {
  mealGroupsByType,
  sampleDate,
  sampleDiaryEntry,
  sampleMealGroup,
  ungroupedByType,
} from '@/.rnstorybook/fixtures/cardNutritionData';
import { AddFoodSheetModals } from '@/components/nutrition/AddFoodSheetModals';
import { BulkFoodActions } from '@/components/nutrition/BulkFoodActions';
import { CategoryGroupedDiary } from '@/components/nutrition/CategoryGroupedDiary';
import { DiaryActionPanels } from '@/components/nutrition/DiaryActionPanels';
import {
  type DiaryCardsProps,
  DiaryFoodCard,
  DiaryGroupCard,
} from '@/components/nutrition/DiaryCards';
import {
  diaryGroupKey,
  diaryLogKey,
  resolveDiarySelection,
  toggleSelectionKey,
} from '@/components/nutrition/foodDiarySelection';
import { FoodDiarySkeleton } from '@/components/nutrition/FoodDiarySkeleton';
import { MealSectionsList } from '@/components/nutrition/MealSectionsList';
import { TimeGroupedDiary } from '@/components/nutrition/TimeGroupedDiary';
import { Button } from '@/components/theme/Button';
import type { AddFoodSheetState } from '@/hooks/useAddFoodSheet';

const meta = { title: 'Nutrition/Diary' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const callbacks: DiaryCardsProps['callbacks'] = {
  onAddFood: fn(),
  onMealMenuPress: fn(),
  onFoodCardPress: fn(),
  onFoodMenuPress: fn(),
  onMealGroupCardPress: fn(),
  onMealGroupMenuPress: fn(),
};
const defaultKeys = new Set([diaryLogKey(sampleDiaryEntry.log.id)]);
const defaultSelection = resolveDiarySelection(
  new Set([diaryLogKey(sampleDiaryEntry.log.id), diaryGroupKey('lunch', sampleMealGroup.groupId)]),
  ungroupedByType,
  mealGroupsByType
);
const totals = { lunch: { calories: 698, protein: 100, carbs: 42, fat: 14 } };

function DiaryExample({
  mode,
  compact = false,
}: {
  mode: 'food' | 'group' | 'categories' | 'time' | 'list';
  compact?: boolean;
}) {
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) => setSelectedKeys((keys) => toggleSelectionKey(keys, key));
  const cardProps: DiaryCardsProps = {
    compact,
    mealGroupImageUrls: {},
    callbacks,
    selection: {
      isSelecting: selectedKeys.size > 0,
      selectedKeys,
      onLongPress: toggle,
      onToggle: toggle,
    },
  };
  const diary = { ...cardProps, ungroupedByType, mealGroupsByType };
  switch (mode) {
    case 'food':
      return (
        <DiaryFoodCard {...cardProps} entry={sampleDiaryEntry} mealType="lunch" timeLabel="12:30" />
      );
    case 'group':
      return (
        <DiaryGroupCard {...cardProps} group={sampleMealGroup} mealType="lunch" timeLabel="12:30" />
      );
    case 'categories':
      return <CategoryGroupedDiary {...diary} byMealType={totals} />;
    case 'time':
      return <TimeGroupedDiary {...diary} localeTag="en-US" />;
    case 'list':
      return (
        <MealSectionsList {...diary} byMealType={totals} grouping="categories" localeTag="en-US" />
      );
  }
}

export const DiaryFood: Story = { render: (_args) => <DiaryExample mode="food" /> };
export const DiaryMealGroup: Story = { render: (_args) => <DiaryExample mode="group" /> };
export const CategoryGrouping: Story = { render: (_args) => <DiaryExample mode="categories" /> };
export const TimeGrouping: Story = { render: (_args) => <DiaryExample mode="time" /> };
export const CompactDiary: Story = { render: (_args) => <DiaryExample mode="list" compact /> };

function BulkExample() {
  const [selected, setSelected] = useState(true);
  return (
    <>
      <Button label="Select two entries" onPress={() => setSelected(true)} />
      {selected ? (
        <BulkFoodActions
          selection={defaultSelection}
          intuitiveMode={false}
          onClearSelection={() => setSelected(false)}
          onRequestAction={fn()}
          onCreateMeal={fn()}
          onSaveForLater={fn()}
        />
      ) : null}
    </>
  );
}

export const BulkActions: Story = { render: (_args) => <BulkExample /> };
const quickActions = {
  selectedActions: ['scan', 'search', 'customMeal'] as const,
  handlers: { scan: fn(), search: fn(), customMeal: fn() },
  onMoreOptions: fn(),
};
export const DiarySkeleton: Story = {
  render: (_args) => (
    <View testID="diary-skeleton">
      <FoodDiarySkeleton
        nutritionDisplay="11111"
        compact={false}
        grouping="categories"
        showReviewCard={false}
        quickActions={quickActions}
      />
    </View>
  ),
};
export const CompactDiarySkeleton: Story = {
  render: (_args) => (
    <FoodDiarySkeleton
      nutritionDisplay="11111"
      compact
      grouping="time"
      showReviewCard
      quickActions={quickActions}
    />
  ),
};

function ActionPanelExample() {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Button label="Copy selected food" onPress={() => setVisible(true)} />
      <DiaryActionPanels
        request={
          visible
            ? {
                scope: 'food',
                panel: 'copy',
                selection: resolveDiarySelection(defaultKeys, ungroupedByType, mealGroupsByType),
                subjectName: sampleDiaryEntry.displayName,
              }
            : null
        }
        selectedDate={sampleDate}
        onClose={() => setVisible(false)}
        onDone={() => setVisible(false)}
        refresh={async () => undefined}
      />
    </>
  );
}

export const CopyFoodPanel: Story = { render: (_args) => <ActionPanelExample /> };

function AddSheetExample() {
  const [panel, setPanel] = useState<AddFoodSheetState['panel']>(null);
  const close = () => setPanel(null);
  const sheet: AddFoodSheetState = {
    openFavoriteMeal: (meal, mealType) => setPanel({ kind: 'favorite', meal, mealType }),
    rows: {
      hasSavedMeals: true,
      onTrackFromSavedPress: (mealType) => setPanel({ kind: 'savedForLater', mealType }),
      onQuickTrackMealPress: (mealType) => setPanel({ kind: 'quickTrack', mealType }),
      onTrackWithExternalAiPress: (mealType) => setPanel({ kind: 'externalLog', mealType }),
    },
    panel,
    openExternalLog: () => setPanel({ kind: 'externalLog', mealType: 'lunch' }),
    closePanel: close,
    completePanel: close,
    stayClosed: close,
    refreshSavedMeals: async () => undefined,
    withReturn: (action) => action,
    returnToSheet: close,
  };
  return (
    <>
      <Button
        label="Open meal entry sheet"
        onPress={() => setPanel({ kind: 'quickTrack', mealType: 'lunch' })}
      />
      <AddFoodSheetModals
        sheet={sheet}
        onLogged={fn()}
        onFirstNutritionLog={fn()}
        logDate={sampleDate}
      />
    </>
  );
}

export const AddFoodPanels: Story = { render: (_args) => <AddSheetExample /> };
