import { TextInput } from 'platework/src/components/TextInput';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';

import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { authenticateForDangerousAction } from '@/utils/dangerousActionAuth';

import { ConfirmationModal } from './ConfirmationModal';

type RestoreConfirmationModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => boolean | void | Promise<boolean | void>;
  isLoading?: boolean;
  passphrase?: string;
  onPassphraseChange?: (passphrase: string) => void;
  replacesData?: boolean;
};

export function RestoreConfirmationModal({
  visible,
  onClose,
  onConfirm,
  isLoading = false,
  passphrase,
  onPassphraseChange,
  replacesData = true,
}: RestoreConfirmationModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const keyboardHeight = useKeyboardState((state) => (state.isVisible ? state.height : 0));
  const [isConfirming, setIsConfirming] = useSubModalState(visible, false);
  const isBusy = isLoading || isConfirming;

  const handleClose = () => {
    onPassphraseChange?.('');
    onClose();
  };

  const handleConfirm = async () => {
    setIsConfirming(true);
    try {
      if (
        replacesData &&
        !(await authenticateForDangerousAction(
          t('settings.advancedSettings.restoreConfirm.authPrompt'),
          'RestoreConfirmationModal.handleConfirm'
        ))
      ) {
        return;
      }

      if ((await onConfirm()) !== false) {
        handleClose();
      }
    } finally {
      setIsConfirming(false);
    }
  };

  let confirmLabel = t('common.confirm');
  if (replacesData) {
    confirmLabel = isBusy
      ? t('settings.advancedSettings.restoreConfirm.confirming')
      : t('settings.advancedSettings.restoreConfirm.confirm');
  }

  return (
    <ConfirmationModal
      visible={visible}
      onClose={handleClose}
      onConfirm={handleConfirm}
      closeOnConfirm={false}
      title={
        replacesData
          ? t('settings.advancedSettings.restoreConfirm.title')
          : t('settings.advancedSettings.confirmImport')
      }
      message={
        replacesData
          ? t('settings.advancedSettings.restoreConfirm.message')
          : t('settings.advancedSettings.importConfirmationSubtitle')
      }
      warning={replacesData ? t('settings.advancedSettings.restoreConfirm.warning') : undefined}
      confirmLabel={confirmLabel}
      variant={replacesData ? 'destructive' : 'primary'}
      isLoading={isBusy}
      keyboardInset={keyboardHeight}
      scrollable
    >
      {passphrase !== undefined && onPassphraseChange ? (
        <View className="gap-3">
          {replacesData ? (
            <Text
              style={{
                fontSize: theme.typography.fontSize.sm,
                color: theme.colors.text.secondary,
              }}
            >
              {t('settings.advancedSettings.importConfirmationSubtitle')}
            </Text>
          ) : null}
          <TextInput
            label={t('settings.advancedSettings.enterDecryptionPhrase')}
            value={passphrase}
            onChangeText={onPassphraseChange}
            placeholder={t('settings.advancedSettings.decryptionPhrasePlaceholder')}
            secureTextEntry
          />
        </View>
      ) : null}
    </ConfirmationModal>
  );
}
