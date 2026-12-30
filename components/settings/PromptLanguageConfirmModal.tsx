import { useTranslation } from 'react-i18next';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import type { PromptLanguage } from '@/constants/promptLanguages';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';

type PromptLanguageConfirmModalProps = {
  language: PromptLanguage | null;
  isOnDevice: boolean;
  onConfirm: (language: PromptLanguage) => void;
  onClose: () => void;
};

export function PromptLanguageConfirmModal({
  language,
  isOnDevice,
  onConfirm,
  onClose,
}: PromptLanguageConfirmModalProps) {
  const { t } = useTranslation();
  const [isOnDeviceStep, setIsOnDeviceStep] = useSubModalVisibility(language !== null);

  const handleConfirm = () => {
    if (language === null) {
      return;
    }

    if (isOnDevice && !isOnDeviceStep) {
      setIsOnDeviceStep(true);
      return;
    }

    onConfirm(language);
    onClose();
  };

  return (
    <ConfirmationModal
      visible={language !== null}
      onClose={onClose}
      onConfirm={handleConfirm}
      closeOnConfirm={false}
      scrollable
      title={t(
        isOnDeviceStep
          ? 'settings.aiSettings.promptLanguage.onDeviceTitle'
          : 'settings.aiSettings.promptLanguage.confirmTitle'
      )}
      message={t(
        isOnDeviceStep
          ? 'settings.aiSettings.promptLanguage.onDeviceMessage'
          : 'settings.aiSettings.promptLanguage.confirmMessage'
      )}
      confirmLabel={t(
        isOnDeviceStep
          ? 'settings.aiSettings.promptLanguage.onDeviceConfirm'
          : 'settings.aiSettings.promptLanguage.confirm'
      )}
      cancelLabel={t('settings.aiSettings.promptLanguage.keepEnglish')}
    />
  );
}
