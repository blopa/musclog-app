import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EditFitnessDetailsBody } from '@/components/EditFitnessDetailsBody';
import { FormFooter } from '@/components/theme/FormFooter';
import type { FitnessDetails } from '@/types/fitnessDetails';
import { isBodyTextWrong } from '@/utils/bodyLimits';

import { FullScreenModal } from './FullScreenModal';

export type { FitnessDetails } from '../../types/fitnessDetails';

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

  const handleFloatingSave = () => {
    const units = currentFormData?.units;
    const isBodyWrong =
      units !== undefined &&
      (['weight', 'height'] as const).some((measure) =>
        isBodyTextWrong(measure, currentFormData?.[measure] ?? '', units, { zeroIsUnset: true })
      );
    if (isBodyWrong) {
      setSubmitAttempt((attempt) => attempt + 1);
      return;
    }

    if (
      currentFormData &&
      currentFormData.units &&
      currentFormData.weight &&
      currentFormData.height &&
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
        <FormFooter label={t('editFitnessDetails.saveChanges')} onPress={handleFloatingSave} />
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
