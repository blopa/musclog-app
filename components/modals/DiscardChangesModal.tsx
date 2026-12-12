import { useTranslation } from 'react-i18next';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';

type DiscardChangesModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export function DiscardChangesModal({ visible, onClose, onConfirm }: DiscardChangesModalProps) {
  const { t } = useTranslation();

  return (
    <ConfirmationModal
      visible={visible}
      onClose={onClose}
      onConfirm={onConfirm}
      variant="destructive"
      title={t('common.discardChanges.title')}
      message={t('common.discardChanges.message')}
      confirmLabel={t('common.discardChanges.discard')}
      cancelLabel={t('common.discardChanges.keepEditing')}
    />
  );
}
