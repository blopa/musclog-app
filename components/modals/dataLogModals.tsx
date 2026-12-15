import { useState } from 'react';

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

import { dataLogActions } from './dataLogActions';
import { DataLogModal, type DataLogModalData, type DataLogModalVariant } from './DataLogModal';

type DataLogLauncherProps = {
  visible: boolean;
  onClose: () => void;
};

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

function createDataLogModal<Variant extends DataLogModalVariant, Extra extends object = object>({
  variant,
  filterVariant,
  batchSize = BATCH_SIZE,
  useLogs,
}: {
  variant: Variant;
  filterVariant?: DataLogFilterVariant;
  batchSize?: number;
  useLogs: (
    params: DataLogListParams,
    props: DataLogLauncherProps & Extra
  ) => DataLogModalData<Variant>;
}) {
  return function DataLogLauncher(props: DataLogLauncherProps & Extra) {
    const { visible, onClose } = props;
    const { searchQuery, filters, modalProps } = useDataLogControls(filterVariant);
    const logs = useLogs({ visible, batchSize, searchQuery, filters }, props);

    return (
      <DataLogModal
        visible={visible}
        onClose={onClose}
        variant={variant}
        actions={dataLogActions[variant]}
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

export const UserMetricDataModal = createDataLogModal<
  'userMetric',
  { metricType?: UserMetricType }
>({
  variant: 'userMetric',
  filterVariant: 'userMetric',
  useLogs: (params, { metricType }) => useUserMetricDataLogs({ ...params, metricType }),
});
