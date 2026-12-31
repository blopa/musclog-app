import { TextInput } from 'platework/src/components/TextInput';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';

import type { AskToContinue } from '@/database/importDb';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { authenticateForDangerousAction } from '@/utils/dangerousActionAuth';
import type { Damage } from '@/utils/rows/damage';

import { damageCopy } from './backupDamageCopy';
import { BackupDamageList } from './BackupDamageList';
import { ConfirmationModal } from './ConfirmationModal';

interface DamageQuestion {
  damage: Damage;
  answer: (continues: boolean) => void;
}

type RestoreConfirmationModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: (askToContinue: AskToContinue) => boolean | void | Promise<boolean | void>;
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
  const [question, setQuestion] = useSubModalState<DamageQuestion | null>(visible, null);
  const { formatInteger } = useFormatAppNumber();
  const isBusy = isLoading || isConfirming;

  const handleClose = () => {
    onPassphraseChange?.('');
    onClose();
  };

  const handleConfirm = async () => {
    let isDeclined = false;
    const askToContinue: AskToContinue = (damage) =>
      new Promise((resolve) => {
        const answer = (continues: boolean) => {
          isDeclined = !continues;
          setQuestion(null);
          resolve(continues);
        };

        setQuestion({ damage, answer });
      });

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

      if ((await onConfirm(askToContinue)) !== false || isDeclined) {
        handleClose();
      }
    } finally {
      setIsConfirming(false);
    }
  };

  if (question) {
    const { damage, answer } = question;
    const { title, message, lost, repaired } = damageCopy(damage, t, formatInteger);

    return (
      <ConfirmationModal
        visible={visible}
        onClose={() => answer(false)}
        onConfirm={() => answer(true)}
        closeOnConfirm={false}
        title={title}
        message={message}
        confirmLabel={t('settings.advancedSettings.damagedBackup.confirm')}
        variant={replacesData ? 'destructive' : 'primary'}
        scrollable
      >
        <BackupDamageList lost={lost} repaired={repaired} />
      </ConfirmationModal>
    );
  }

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
