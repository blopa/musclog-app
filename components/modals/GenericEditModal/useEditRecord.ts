import { useCallback, useMemo } from 'react';

import type { DataLogModalVariant } from '@/components/modals/DataLogModal';
import type { Units } from '@/constants/settings';
import { database } from '@/database';
import UserMetric from '@/database/models/UserMetric';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useSettings } from '@/hooks/useSettings';
import {
  gramsToDisplay,
  isLengthMetricType,
  isWeightMetricType,
  kgToDisplay,
  metricValueToDisplay,
  storedHeightToCm,
  storedWeightToKg,
} from '@/utils/unitConversion';

import { getInitialValues, saveRecord } from './entityEditConfig';
import type { EditFormValues } from './types';

type UseEditRecordResult = {
  initialValues: EditFormValues;
  isLoading: boolean;
  error: string | null;
  save: (values: EditFormValues) => Promise<void>;
};

const ENTITY_TABLE_MAP: Record<DataLogModalVariant, string> = {
  meal: 'meals',
  nutrition_log: 'nutrition_logs',
  food: 'foods',
  foodPortion: 'food_portions',
  exercise: 'exercises',
  workoutLog: 'workout_logs',
  workoutTemplate: 'workout_templates',
  userMetric: 'user_metrics',
  nutritionGoal: 'nutrition_goals',
  nutritionCheckin: 'nutrition_checkins',
  chatMessage: 'chat_messages',
};

type EditTarget = { entityType: DataLogModalVariant; recordId: string; units: Units };

type EditRecordLoad = { initialValues: EditFormValues; error: string | null };

const NO_EDIT_RECORD: EditRecordLoad = { initialValues: {}, error: null };

async function readEditRecord({
  entityType,
  recordId,
  units,
}: EditTarget): Promise<EditRecordLoad> {
  try {
    const tableName = ENTITY_TABLE_MAP[entityType];
    if (!tableName) {
      throw new Error(`Unknown entity type: ${entityType}`);
    }

    const record = await database.get(tableName).find(recordId);

    if (!record || (record as any).deletedAt) {
      throw new Error('Record not found or deleted');
    }

    let values = await getInitialValues(entityType, record);

    if (entityType === 'userMetric') {
      const type = values.type as string;
      if (isWeightMetricType(type) || isLengthMetricType(type)) {
        const decrypted = await (record as UserMetric).getDecrypted();
        const rawValue = (values.value as number) ?? 0;
        const normalizedValue = isWeightMetricType(type)
          ? storedWeightToKg(rawValue, decrypted.unit)
          : storedHeightToCm(rawValue, decrypted.unit);
        values = { ...values, value: metricValueToDisplay(normalizedValue, type, units) };
      }
    }

    if (entityType === 'nutritionGoal' && values.targetWeight != null) {
      values = {
        ...values,
        targetWeight: kgToDisplay(values.targetWeight as number, units),
      };
    }

    if (entityType === 'nutritionCheckin' && values.targetWeight != null) {
      values = {
        ...values,
        targetWeight: kgToDisplay(values.targetWeight as number, units),
      };
    }

    if (entityType === 'foodPortion' && values.gramWeight != null) {
      values = {
        ...values,
        gramWeight: gramsToDisplay(values.gramWeight as number, units),
      };
    }

    return { initialValues: values, error: null };
  } catch (err) {
    console.error('Error fetching record for edit:', err);

    return {
      initialValues: {},
      error: err instanceof Error ? err.message : 'Failed to load record',
    };
  }
}

export function useEditRecord(
  entityType: DataLogModalVariant | null,
  recordId: string | null,
  visible: boolean
): UseEditRecordResult {
  const { units } = useSettings();
  const target = useMemo<EditTarget | null>(
    () => (entityType && recordId ? { entityType, recordId, units } : null),
    [entityType, recordId, units]
  );
  const {
    value: { initialValues, error },
    isLoading,
  } = useKeyedAsync(
    target,
    (loadTarget) => (loadTarget ? readEditRecord(loadTarget) : Promise.resolve(NO_EDIT_RECORD)),
    NO_EDIT_RECORD,
    { scope: 'useEditRecord.load', enabled: visible && target !== null }
  );

  const save = useCallback(
    async (values: EditFormValues) => {
      if (!entityType || !recordId) {
        throw new Error('Cannot save: missing entity type or record ID');
      }

      await saveRecord(entityType, recordId, values, { units });
    },
    [entityType, recordId, units]
  );

  return {
    initialValues,
    isLoading,
    error,
    save,
  };
}
