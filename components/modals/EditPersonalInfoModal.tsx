import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EditPersonalInfoBody, type PersonalInfo } from '@/components/EditPersonalInfoBody';
import { FormFooter } from '@/components/theme/FormFooter';

import { FullScreenModal } from './FullScreenModal';

type EditPersonalInfoModalProps = {
  visible: boolean;
  onClose: () => void;
  onSave?: (data: PersonalInfo & { photoUri?: string }) => void;
  initialData?: PersonalInfo & { photoUri?: string };
  hideDob?: boolean;
};

export function EditPersonalInfoModal({
  visible,
  onClose,
  onSave,
  initialData,
  hideDob = false,
}: EditPersonalInfoModalProps) {
  const { t } = useTranslation();
  const [currentFormData, setCurrentFormData] = useState<
    (PersonalInfo & { photoUri?: string }) | undefined
  >(undefined);

  const handleSave = ({
    fullName,
    email,
    dob,
    gender,
    handedness,
    photoUri,
    avatarIcon,
    avatarColor,
    trackCycle,
  }: PersonalInfo & { photoUri?: string }) => {
    onSave?.({
      fullName,
      email,
      dob,
      gender,
      handedness,
      photoUri,
      avatarIcon,
      avatarColor,
      trackCycle,
    });
    onClose();
  };

  const handleFloatingSave = () => {
    if (currentFormData) {
      handleSave(currentFormData);
    }
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('editPersonalInfo.title')}
      footer={<FormFooter label={t('editPersonalInfo.saveChanges')} onPress={handleFloatingSave} />}
    >
      <EditPersonalInfoBody
        initialData={initialData}
        onSave={handleSave}
        onFormChange={setCurrentFormData}
        hideSaveButton
        hideDob={hideDob}
      />
    </FullScreenModal>
  );
}
