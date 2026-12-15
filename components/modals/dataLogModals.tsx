import { type ComponentProps, useState } from 'react';

import type { UserMetricType } from '@/database/models/UserMetric';
import { useChatMessageDataLogs } from '@/hooks/useChatMessageDataLogs';
import { useExerciseDataLogs } from '@/hooks/useExerciseDataLogs';
import { useFoodDataLogs } from '@/hooks/useFoodDataLogs';
import { useFoodPortionDataLogs } from '@/hooks/useFoodPortionDataLogs';
import { useFoodsDataLogs } from '@/hooks/useFoodsDataLogs';
import { useMealDataLogs } from '@/hooks/useMealDataLogs';
import { useNutritionCheckinDataLogs } from '@/hooks/useNutritionCheckinDataLogs';
import { useNutritionGoalDataLogs } from '@/hooks/useNutritionGoalDataLogs';
import { useUserMetricDataLogs } from '@/hooks/useUserMetricDataLogs';
import { useWorkoutLogDataLogs } from '@/hooks/useWorkoutLogDataLogs';
import { useWorkoutTemplateDataLogs } from '@/hooks/useWorkoutTemplateDataLogs';
import {
  type DataLogFilterState,
  type DataLogFilterVariant,
  EMPTY_FILTERS,
} from '@/utils/dataLogFilters';

import { DataLogModal, type DataLogModalVariant } from './DataLogModal';

type DataLogLauncherProps = {
  visible: boolean;
  onClose: () => void;
};

type DataLogList = Omit<
  ComponentProps<typeof DataLogModal>,
  'visible' | 'onClose' | 'variant' | 'searchQuery' | 'onSearchQueryChange' | 'filtering'
>;

type DataLogListParams = {
  visible: boolean;
  batchSize: number;
  searchQuery: string;
  filters: DataLogFilterState | undefined;
};

const BATCH_SIZE = 20;

function useDataLogControls(filterVariant?: DataLogFilterVariant) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<DataLogFilterState | undefined>(
    filterVariant ? EMPTY_FILTERS[filterVariant] : undefined
  );

  return {
    searchQuery,
    filters,
    modalProps: {
      searchQuery,
      onSearchQueryChange: setSearchQuery,
      filtering: filters ? { value: filters, onChange: setFilters } : undefined,
    },
  };
}

function createDataLogModal({
  variant,
  filterVariant,
  batchSize = BATCH_SIZE,
  useLogs,
}: {
  variant: DataLogModalVariant;
  filterVariant?: DataLogFilterVariant;
  batchSize?: number;
  useLogs: (params: DataLogListParams) => DataLogList;
}) {
  return function DataLogLauncher({ visible, onClose }: DataLogLauncherProps) {
    const { searchQuery, filters, modalProps } = useDataLogControls(filterVariant);
    const logs = useLogs({ visible, batchSize, searchQuery, filters });

    return (
      <DataLogModal
        visible={visible}
        onClose={onClose}
        variant={variant}
        {...modalProps}
        {...logs}
      />
    );
  };
}

export const MealDataModal = createDataLogModal({ variant: 'meal', useLogs: useMealDataLogs });

export const NutritionLogModal = createDataLogModal({
  variant: 'nutrition_log',
  filterVariant: 'nutrition_log',
  useLogs: useFoodDataLogs,
});

export const FoodDataModal = createDataLogModal({
  variant: 'food',
  filterVariant: 'food',
  useLogs: useFoodsDataLogs,
});

export const FoodPortionDataModal = createDataLogModal({
  variant: 'foodPortion',
  useLogs: useFoodPortionDataLogs,
});

export const ExerciseDataModal = createDataLogModal({
  variant: 'exercise',
  filterVariant: 'exercise',
  useLogs: useExerciseDataLogs,
});

export const WorkoutLogDataModal = createDataLogModal({
  variant: 'workoutLog',
  filterVariant: 'workoutLog',
  useLogs: useWorkoutLogDataLogs,
});

export const WorkoutTemplateDataModal = createDataLogModal({
  variant: 'workoutTemplate',
  useLogs: useWorkoutTemplateDataLogs,
});

export const ChatMessageDataModal = createDataLogModal({
  variant: 'chatMessage',
  batchSize: 30,
  useLogs: useChatMessageDataLogs,
});

export const NutritionGoalDataModal = createDataLogModal({
  variant: 'nutritionGoal',
  useLogs: useNutritionGoalDataLogs,
});

export const NutritionCheckinDataModal = createDataLogModal({
  variant: 'nutritionCheckin',
  useLogs: useNutritionCheckinDataLogs,
});

export function UserMetricDataModal({
  visible,
  onClose,
  metricType,
}: DataLogLauncherProps & { metricType?: UserMetricType }) {
  const { searchQuery, filters, modalProps } = useDataLogControls('userMetric');
  const logs = useUserMetricDataLogs({
    visible,
    batchSize: BATCH_SIZE,
    searchQuery,
    metricType,
    filters,
  });

  return (
    <DataLogModal
      visible={visible}
      onClose={onClose}
      variant="userMetric"
      {...modalProps}
      {...logs}
    />
  );
}
