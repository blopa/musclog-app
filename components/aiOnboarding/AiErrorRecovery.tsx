import { CloudOff } from 'lucide-react-native';
import { ErrorStateCard } from 'platework/src/components/ErrorStateCard';
import { TextButton } from 'platework/src/components/TextButton';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  RECOVERY,
  RECOVERY_ACTION_LABEL_KEYS,
  type RecoveryAction,
} from '@/components/aiOnboarding/recoveryActions';
import type { AiOnboardingErrorKind } from '@/utils/aiOnboarding/chatState';

type AiErrorRecoveryProps = {
  kind: AiOnboardingErrorKind;
  onAction: (action: RecoveryAction) => void;
  profileMode?: boolean;
};

export function AiErrorRecovery({ kind, onAction, profileMode = false }: AiErrorRecoveryProps) {
  const { t } = useTranslation();
  const recovery = RECOVERY[kind];
  const [primary, ...others] = recovery.actions;

  return (
    <View className="gap-3 px-4 py-3">
      <ErrorStateCard
        icon={CloudOff}
        title={t(recovery.titleKey)}
        description={t(recovery.descriptionKey)}
        buttonLabel={t(RECOVERY_ACTION_LABEL_KEYS[primary])}
        onButtonPress={() => onAction(primary)}
      />
      {others.length > 0 ? (
        <View className="items-center">
          {others.map((action) => (
            <TextButton
              key={action}
              align="center"
              label={
                action === 'continueGuided' && profileMode
                  ? t('aiOnboarding.common.editManually')
                  : t(RECOVERY_ACTION_LABEL_KEYS[action])
              }
              onPress={() => onAction(action)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
