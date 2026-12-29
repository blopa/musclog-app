import { FormFooter } from 'platework/src/components/FormFooter';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { EditPersonalInfoBody, type PersonalInfo } from '@/components/EditPersonalInfoBody';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useFormBaseline } from '@/hooks/useFormBaseline';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';

type PersonalInfoForm = PersonalInfo & { photoUri?: string };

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
  const [formState, setFormState] = useKeyedState<{ data?: PersonalInfoForm }>(
    () => ({}),
    [visible]
  );
  const currentFormData = formState.data;
  const handleFormChange = useCallback(
    (data: PersonalInfoForm) => setFormState({ data }),
    [setFormState]
  );
  const isDirty = useFormBaseline(currentFormData ?? null, {
    ready: currentFormData !== undefined,
    resetKeys: [visible],
  });
  const discardGuard = useDiscardGuard({ visible, isDirty, onDiscard: onClose });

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
      onClose={discardGuard.requestClose}
      title={t('editPersonalInfo.title')}
      footer={<FormFooter label={t('editPersonalInfo.saveChanges')} onPress={handleFloatingSave} />}
    >
      <EditPersonalInfoBody
        initialData={initialData}
        onSave={handleSave}
        onFormChange={handleFormChange}
        hideSaveButton
        hideDob={hideDob}
      />
      <DiscardChangesModal {...discardGuard.confirmationProps} />
    </FullScreenModal>
  );
}
