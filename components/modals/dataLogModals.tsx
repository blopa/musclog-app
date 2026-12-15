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

import { DataLogModal } from './DataLogModal';

type DataLogLauncherProps = {
  visible: boolean;
  onClose: () => void;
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

export function MealDataModal({ visible, onClose }: DataLogLauncherProps) {
  const { searchQuery, modalProps } = useDataLogControls();
  const logs = useMealDataLogs({ visible, batchSize: BATCH_SIZE, searchQuery });

  return (
    <DataLogModal visible={visible} onClose={onClose} variant="meal" {...modalProps} {...logs} />
  );
}

export function NutritionLogModal({ visible, onClose }: DataLogLauncherProps) {
  const { searchQuery, filters, modalProps } = useDataLogControls('nutrition_log');
  const logs = useFoodDataLogs({ visible, batchSize: BATCH_SIZE, searchQuery, filters });

  return (
    <DataLogModal
      visible={visible}
      onClose={onClose}
      variant="nutrition_log"
      {...modalProps}
      {...logs}
    />
  );
}

export function FoodDataModal({ visible, onClose }: DataLogLauncherProps) {
  const { searchQuery, filters, modalProps } = useDataLogControls('food');
  const logs = useFoodsDataLogs({ visible, batchSize: BATCH_SIZE, searchQuery, filters });

  return (
    <DataLogModal visible={visible} onClose={onClose} variant="food" {...modalProps} {...logs} />
  );
}

export function FoodPortionDataModal({ visible, onClose }: DataLogLauncherProps) {
  const { searchQuery, modalProps } = useDataLogControls();
  const logs = useFoodPortionDataLogs({ visible, batchSize: BATCH_SIZE, searchQuery });

  return (
    <DataLogModal
      visible={visible}
      onClose={onClose}
      variant="foodPortion"
      {...modalProps}
      {...logs}
    />
  );
}

export function ExerciseDataModal({ visible, onClose }: DataLogLauncherProps) {
  const { searchQuery, filters, modalProps } = useDataLogControls('exercise');
  const logs = useExerciseDataLogs({ visible, batchSize: BATCH_SIZE, searchQuery, filters });

  return (
    <DataLogModal
      visible={visible}
      onClose={onClose}
      variant="exercise"
      {...modalProps}
      {...logs}
    />
  );
}

export function WorkoutLogDataModal({ visible, onClose }: DataLogLauncherProps) {
  const { searchQuery, filters, modalProps } = useDataLogControls('workoutLog');
  const logs = useWorkoutLogDataLogs({ visible, batchSize: BATCH_SIZE, searchQuery, filters });

  return (
    <DataLogModal
      visible={visible}
      onClose={onClose}
      variant="workoutLog"
      {...modalProps}
      {...logs}
    />
  );
}

export function WorkoutTemplateDataModal({ visible, onClose }: DataLogLauncherProps) {
  const { searchQuery, modalProps } = useDataLogControls();
  const logs = useWorkoutTemplateDataLogs({ visible, batchSize: BATCH_SIZE, searchQuery });

  return (
    <DataLogModal
      visible={visible}
      onClose={onClose}
      variant="workoutTemplate"
      {...modalProps}
      {...logs}
    />
  );
}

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

export function ChatMessageDataModal({ visible, onClose }: DataLogLauncherProps) {
  const { searchQuery, modalProps } = useDataLogControls();
  const logs = useChatMessageDataLogs({ visible, batchSize: 30, searchQuery });

  return (
    <DataLogModal
      visible={visible}
      onClose={onClose}
      variant="chatMessage"
      {...modalProps}
      {...logs}
    />
  );
}

export function NutritionGoalDataModal({ visible, onClose }: DataLogLauncherProps) {
  const { searchQuery, modalProps } = useDataLogControls();
  const logs = useNutritionGoalDataLogs({ visible, batchSize: BATCH_SIZE, searchQuery });

  return (
    <DataLogModal
      visible={visible}
      onClose={onClose}
      variant="nutritionGoal"
      {...modalProps}
      {...logs}
    />
  );
}

export function NutritionCheckinDataModal({ visible, onClose }: DataLogLauncherProps) {
  const { searchQuery, modalProps } = useDataLogControls();
  const logs = useNutritionCheckinDataLogs({ visible, batchSize: BATCH_SIZE, searchQuery });

  return (
    <DataLogModal
      visible={visible}
      onClose={onClose}
      variant="nutritionCheckin"
      {...modalProps}
      {...logs}
    />
  );
}
