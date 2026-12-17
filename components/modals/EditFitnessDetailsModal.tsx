import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { EditFitnessDetailsBody } from '@/components/EditFitnessDetailsBody';
import { FormFooter } from '@/components/theme/FormFooter';
import type { FitnessDetails } from '@/types/fitnessDetails';
import { type BodyMeasure, bodyRangeText, isBodyTextWrong } from '@/utils/bodyLimits';

import { FullScreenModal } from './FullScreenModal';

export type { FitnessDetails } from '../../types/fitnessDetails';

const BODY_MEASURES = ['weight', 'height'] as const;

const BODY_LABEL_KEYS = {
  weight: 'editFitnessDetails.currentWeight',
  height: 'editFitnessDetails.height',
} as const satisfies Record<BodyMeasure, string>;

type EditFitnessDetailsModalProps = {
  visible: boolean;
  onClose: () => void;
  onSave?: (data: FitnessDetails) => void;
  initialData?: Partial<FitnessDetails>;
};

export function EditFitnessDetailsModal({
  visible,
  onClose,
  onSave,
  initialData,
}: EditFitnessDetailsModalProps) {
  const { t } = useTranslation();
  const [currentFormData, setCurrentFormData] = useState<Partial<FitnessDetails> | undefined>(
    undefined
  );
  const [submitAttempt, setSubmitAttempt] = useState(0);

  const handleSave = (data: FitnessDetails) => {
    onSave?.(data);
    onClose();
  };

  const units = currentFormData?.units;
  const wrongMeasures = BODY_MEASURES.filter(
    (measure) =>
      units !== undefined &&
      isBodyTextWrong(measure, currentFormData?.[measure] ?? '', units, { zeroIsUnset: true })
  );

  const handleFloatingSave = () => {
    if (wrongMeasures.length > 0) {
      setSubmitAttempt((attempt) => attempt + 1);
      return;
    }

    if (
      currentFormData &&
      currentFormData.units &&
      currentFormData.weight != null &&
      currentFormData.height != null &&
      currentFormData.gender &&
      currentFormData.weightGoal != null &&
      currentFormData.fitnessGoal &&
      currentFormData.activityLevel != null &&
      currentFormData.experience
    ) {
      handleSave(currentFormData as FitnessDetails);
    }
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('editFitnessDetails.title')}
      footer={
        <View className="gap-2">
          {units !== undefined && submitAttempt > 0
            ? wrongMeasures.map((measure) => (
                <Text
                  key={measure}
                  accessibilityRole="alert"
                  className="text-center text-sm text-status-error"
                >
                  {t(BODY_LABEL_KEYS[measure])}: {bodyRangeText(t, measure, units)}
                </Text>
              ))
            : null}
          <FormFooter label={t('editFitnessDetails.saveChanges')} onPress={handleFloatingSave} />
        </View>
      }
    >
      <EditFitnessDetailsBody
        onClose={onClose}
        onSave={handleSave}
        onFormChange={setCurrentFormData}
        initialData={initialData}
        submitAttempt={submitAttempt}
        hideSaveButton
      />
    </FullScreenModal>
  );
}
