import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { action } from 'storybook/actions';

import AddUserMetricEntryComponent from '@/components/modals/AddUserMetricEntryModal';
import { BodyMetricsHistoryFilterMenu as BodyMetricsHistoryFilterComponent } from '@/components/modals/BodyMetricsHistoryFilterMenu';
import BodyMetricsHistoryComponent from '@/components/modals/BodyMetricsHistoryModal';
import { CheckinDetailsModal as CheckinDetailsComponent } from '@/components/modals/CheckinDetailsModal';
import { CircadianScienceModal as CircadianScienceComponent } from '@/components/modals/CircadianScienceModal';
import {
  DataLogFilterButton as DataLogFilterButtonComponent,
  DataLogFilterChips as DataLogFilterChipsComponent,
} from '@/components/modals/DataLogFilterChips';
import { DataLogFilterSheet as DataLogFilterSheetComponent } from '@/components/modals/DataLogFilterSheet';
import {
  DataLogItemCard as DataLogItemCardComponent,
  DataLogItemCardSkeleton as DataLogItemCardSkeletonComponent,
} from '@/components/modals/DataLogItemCard';
import { DataLogModal as DataLogComponent } from '@/components/modals/DataLogModal';
import {
  ChatMessageDataModal as ChatMessageDataComponent,
  ExerciseDataModal as ExerciseDataComponent,
  FoodDataModal as FoodDataComponent,
  FoodPortionDataModal as FoodPortionDataComponent,
  MealDataModal as MealDataComponent,
  NutritionCheckinDataModal as NutritionCheckinDataComponent,
  NutritionGoalDataModal as NutritionGoalDataComponent,
  NutritionLogModal as NutritionLogComponent,
  UserMetricDataModal as UserMetricDataComponent,
  WorkoutLogDataModal as WorkoutLogDataComponent,
  WorkoutTemplateDataModal as WorkoutTemplateDataComponent,
} from '@/components/modals/dataLogModals';
import { EditPeriodModal as EditPeriodComponent } from '@/components/modals/EditPeriodModal';
import type { CyclePeriodDto } from '@/utils/cycle/types';
import { type DataLogFilterState, EMPTY_FILTERS } from '@/utils/dataLogFilters';

import { finishModalA, modalAStory, recordModalAAsync } from './ModalAStorySupport';

const meta = { title: 'Modals/History, records and cycle' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const AddUserMetricEntryModal: Story = modalAStory('add body metric', (onClose) => (
  <AddUserMetricEntryComponent
    visible
    initialDate={new Date()}
    onClose={onClose}
    onSave={finishModalA(onClose, 'Save sample metric')}
  />
));

export const BodyMetricsHistoryFilterMenu: Story = modalAStory('body metrics filter', (onClose) => (
  <BodyMetricsHistoryFilterComponent
    visible
    initialFilters={{ sortOrder: 'newestFirst', trend: 'increased' }}
    onClose={onClose}
    onApplyFilters={finishModalA(onClose, 'Apply metric filters')}
    onClearFilters={action('Clear metric filters')}
  />
));

export const BodyMetricsHistoryModal: Story = modalAStory('body metrics history', (onClose) => (
  <BodyMetricsHistoryComponent visible onClose={onClose} />
));

export const CheckinDetailsModal: Story = modalAStory('nutrition check-in', (onClose) => (
  <CheckinDetailsComponent visible checkinId="storybook-checkin" onClose={onClose} />
));

export const CircadianScienceModal: Story = modalAStory('circadian energy', (onClose) => (
  <CircadianScienceComponent visible tdee={2300} onClose={onClose} />
));

const selectedFilters: DataLogFilterState = {
  variant: 'nutrition_log',
  selected: { range: ['30d'], mealTypes: ['breakfast', 'lunch'] },
};

function DataFilterButtonExample() {
  const [filters, setFilters] = useState(selectedFilters);
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-3">
      <DataLogFilterButtonComponent filters={filters} onPress={() => setOpen(true)} />
      <DataLogFilterSheetComponent
        visible={open}
        filters={filters}
        onClose={() => setOpen(false)}
        onApply={(value) => {
          setFilters(value);
          action('Apply filters')(value);
          setOpen(false);
        }}
      />
    </View>
  );
}

export const DataLogFilterButton: Story = { render: (_args) => <DataFilterButtonExample /> };

function DataFilterChipsExample() {
  const [filters, setFilters] = useState(selectedFilters);
  return (
    <DataLogFilterChipsComponent
      filters={filters}
      onChange={(next) => {
        setFilters(next);
        action('Change filters')(next);
      }}
    />
  );
}

export const DataLogFilterChips: Story = { render: (_args) => <DataFilterChipsExample /> };

export const DataLogFilterSheet: Story = modalAStory('data record filters', (onClose) => (
  <DataLogFilterSheetComponent
    visible
    filters={selectedFilters}
    onClose={onClose}
    onApply={finishModalA(onClose, 'Apply filters')}
  />
));

export const DataLogItemCard: Story = {
  render: (_args) => (
    <View className="gap-3">
      <DataLogItemCardComponent
        index={0}
        name="Roasted chicken breast"
        subtitle="165 kcal · 31 g protein · 100 g"
        icon="restaurant-menu"
        iconColor="#99E885"
        iconBgColor="#103214"
        isFavorite
        onPress={action('Open favourite record')}
      />
      <DataLogItemCardComponent
        index={1}
        name="Homemade multigrain sourdough sandwich with roasted garlic and basil"
        subtitle="293 kcal · 12 g protein"
        icon="restaurant-menu"
        iconColor="#BDF0B0"
        iconBgColor="#103214"
        isFavorite={false}
        onPress={action('Open long-name record')}
      />
    </View>
  ),
};

export const DataLogItemCardSkeleton: Story = {
  render: (_args) => (
    <View className="gap-3">
      <DataLogItemCardSkeletonComponent />
      <DataLogItemCardSkeletonComponent />
    </View>
  ),
};

function DataLogExample({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState('');
  const [dateTimestamp] = useState(() => Date.now());
  return (
    <DataLogComponent
      visible
      onClose={onClose}
      variant="foodPortion"
      actions={{
        remove: recordModalAAsync('Remove sample portion'),
        duplicate: recordModalAAsync('Duplicate sample portion'),
      }}
      searchQuery={search}
      onSearchQueryChange={setSearch}
      dayGroups={[
        {
          date: 'Today',
          dateTimestamp,
          items: [
            {
              id: 'storybook-portion-1',
              name: 'Large egg',
              icon: 'egg',
              iconColor: '#99E885',
              iconBgColor: '#103214',
              portionGramWeight: 60,
            },
            {
              id: 'storybook-portion-2',
              name: 'Cup cooked rice',
              icon: 'local-cafe',
              iconColor: '#99E885',
              iconBgColor: '#103214',
              portionGramWeight: 180,
            },
          ].filter((item) => item.name.toLowerCase().includes(search.toLowerCase())),
        },
      ]}
      isLoading={false}
      isLoadingMore={false}
      hasMore={false}
      loadMore={recordModalAAsync('Load more portions')}
      refresh={recordModalAAsync('Refresh portions')}
    />
  );
}

export const DataLogModal: Story = modalAStory('portion data records', (onClose) => (
  <DataLogExample onClose={onClose} />
));

export const DataLogEmpty: Story = modalAStory('empty data records', (onClose) => (
  <DataLogComponent
    visible
    onClose={onClose}
    variant="food"
    actions={{ remove: recordModalAAsync('Remove food') }}
    searchQuery=""
    onSearchQueryChange={action('Search')}
    dayGroups={[]}
    isLoading={false}
    isLoadingMore={false}
    hasMore={false}
    loadMore={recordModalAAsync('Load foods')}
    refresh={recordModalAAsync('Refresh foods')}
    filtering={{ value: EMPTY_FILTERS.food, onChange: action('Change filters') }}
  />
));

export const MealDataModal: Story = modalAStory('meal data records', (onClose) => (
  <MealDataComponent visible onClose={onClose} />
));
export const NutritionLogModal: Story = modalAStory('nutrition log records', (onClose) => (
  <NutritionLogComponent visible onClose={onClose} />
));
export const FoodDataModal: Story = modalAStory('food library records', (onClose) => (
  <FoodDataComponent visible onClose={onClose} />
));
export const FoodPortionDataModal: Story = modalAStory('food portion records', (onClose) => (
  <FoodPortionDataComponent visible onClose={onClose} />
));
export const ExerciseDataModal: Story = modalAStory('exercise records', (onClose) => (
  <ExerciseDataComponent visible onClose={onClose} />
));
export const WorkoutLogDataModal: Story = modalAStory('workout log records', (onClose) => (
  <WorkoutLogDataComponent visible onClose={onClose} />
));
export const WorkoutTemplateDataModal: Story = modalAStory(
  'workout template records',
  (onClose) => <WorkoutTemplateDataComponent visible onClose={onClose} />
);
export const ChatMessageDataModal: Story = modalAStory('chat message records', (onClose) => (
  <ChatMessageDataComponent visible onClose={onClose} />
));
export const NutritionGoalDataModal: Story = modalAStory('nutrition goal records', (onClose) => (
  <NutritionGoalDataComponent visible onClose={onClose} />
));
export const NutritionCheckinDataModal: Story = modalAStory(
  'nutrition check-in records',
  (onClose) => <NutritionCheckinDataComponent visible onClose={onClose} />
);
export const UserMetricDataModal: Story = modalAStory('user metric records', (onClose) => (
  <UserMetricDataComponent visible onClose={onClose} />
));

const period: CyclePeriodDto = {
  id: 'storybook-period',
  cycleId: 'storybook-cycle',
  startDate: new Date(2026, 10, 19).getTime(),
  endDate: new Date(2026, 10, 23).getTime(),
  endKind: 'logged',
  timezone: '+01:00',
  excludedFromStats: false,
  note: '',
};

export const EditPeriodModal: Story = modalAStory('edit historical period', (onClose) => (
  <EditPeriodComponent visible period={period} isLatest onClose={onClose} />
));
