import { Button } from 'platework/src/components/Button';
import { TextButton } from 'platework/src/components/TextButton';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type { SetupNudgeTrigger } from '@/utils/setupNudge';

const COPY: Record<SetupNudgeTrigger, { titleKey: string; messageKey: string }> = {
  food: {
    titleKey: 'onboarding.setupNudge.food.title',
    messageKey: 'onboarding.setupNudge.food.message',
  },
  workout: {
    titleKey: 'onboarding.setupNudge.workout.title',
    messageKey: 'onboarding.setupNudge.workout.message',
  },
};

export type SetupNudgeCardProps = {
  trigger: SetupNudgeTrigger;
  onFinish: () => void;
  onDismiss: () => void;
};

export function SetupNudgeCard({ trigger, onFinish, onDismiss }: SetupNudgeCardProps) {
  const { t } = useTranslation();

  return (
    <SkinBox
      className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
      testID={`setup-nudge-${trigger}`}
    >
      <View className="gap-1">
        <Text className="text-base font-semibold text-text-primary">
          {t(COPY[trigger].titleKey)}
        </Text>
        <Text className="text-sm text-text-secondary">{t(COPY[trigger].messageKey)}</Text>
      </View>
      <View className="flex-row flex-wrap items-center justify-center gap-3">
        <View className="grow">
          <Button
            label={t('common.finishSetup')}
            variant="accent"
            size="md"
            onPress={onFinish}
            style={{ alignSelf: 'stretch' }}
            testID="setup-nudge-finish"
          />
        </View>
        <TextButton
          label={t('onboarding.setupNudge.notNow')}
          tone="muted"
          onPress={onDismiss}
          testID="setup-nudge-dismiss"
        />
      </View>
    </SkinBox>
  );
}
