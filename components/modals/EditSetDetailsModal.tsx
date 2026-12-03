import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/theme/Button';
import NewNumericalInput from '@/components/theme/NewNumericalInput';
import type { Units } from '@/constants/settings';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { getWeightUnitI18nKey } from '@/utils/units';

import { CenteredModal } from './CenteredModal';

type EditSetDetailsModalProps = {
  visible: boolean;
  onClose: () => void;
  onSave: (data: { weight: number; reps: number; partials: number; repsInReserve: number }) => void;
  setLabel: string;
  initialWeight: number;
  initialReps: number;
  initialPartials: number;
  initialRepsInReserve: number;
  showRir?: boolean;
  weightStep?: number;
  units?: Units;
};

export function EditSetDetailsModal({
  visible,
  onClose,
  onSave,
  setLabel,
  initialWeight,
  initialReps,
  initialPartials,
  initialRepsInReserve,
  showRir = false,
  weightStep = 0.5,
  units: unitsOverride,
}: EditSetDetailsModalProps) {
  const { t } = useTranslation();
  const { units: accountUnits } = useSettings();
  const units = unitsOverride ?? accountUnits;
  const weightUnitKey = getWeightUnitI18nKey(units);
  const syncKey = visible
    ? [initialWeight, initialReps, initialPartials, initialRepsInReserve, showRir].join('|')
    : null;
  const [weight, setWeight] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initialWeight : previous.value),
    [syncKey]
  );
  const [reps, setReps] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initialReps : previous.value),
    [syncKey]
  );
  const [partials, setPartials] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initialPartials : previous.value),
    [syncKey]
  );
  const [repsInReserve, setRepsInReserve] = useKeyedState<number>(
    (previous) => {
      if (previous === undefined || visible) {
        return showRir ? initialRepsInReserve : 0;
      }

      return previous.value;
    },
    [syncKey]
  );

  const handleSave = () => {
    onSave({ weight, reps, partials, repsInReserve: showRir ? repsInReserve : 0 });
    onClose();
  };

  return (
    <CenteredModal
      visible={visible}
      onClose={onClose}
      title={t('editSetDetails.title')}
      subtitle={t('editSetDetails.subtitle', { setLabel })}
      footer={
        <View className="flex-row items-stretch gap-3">
          <Button
            label={t('editSetDetails.cancel')}
            variant="outline"
            size="sm"
            width="flex-1"
            onPress={onClose}
          />
          <Button
            label={t('editSetDetails.saveChanges')}
            variant="accent"
            size="sm"
            width="flex-1"
            onPress={handleSave}
          />
        </View>
      }
    >
      <View className="gap-6">
        <NewNumericalInput
          label={`${t('workoutSession.weight')} (${t(weightUnitKey)})`}
          value={weight}
          onChange={setWeight}
          min={0}
          step={weightStep}
        />

        <NewNumericalInput
          label={t('workoutSession.reps')}
          value={reps}
          onChange={setReps}
          min={0}
          step={1}
        />

        <NewNumericalInput
          label={t('editSetDetails.partialReps')}
          value={partials}
          onChange={setPartials}
          min={0}
          step={1}
        />

        {showRir ? (
          <NewNumericalInput
            label={t('editSetDetails.repsInReserve')}
            value={repsInReserve}
            onChange={setRepsInReserve}
            min={0}
            step={1}
          />
        ) : null}
      </View>
    </CenteredModal>
  );
}
