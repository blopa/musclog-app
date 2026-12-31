import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { InfoCard } from 'platework/src/components/InfoCard';
import { TextButton } from 'platework/src/components/TextButton';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';

import { ChooseReplacedPhone } from '@/components/cloud/ChooseReplacedPhone';
import { CloudAccountPanel } from '@/components/cloud/CloudAccountPanel';
import { cloudFailureText, providerName } from '@/components/cloud/cloudCopy';
import { type CloudDialog, cloudDialogCopy } from '@/components/cloud/cloudDialogs';
import { CloudIntro } from '@/components/cloud/CloudIntro';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { PremiumModal } from '@/components/modals/PremiumModal';
import { useSnackbar } from '@/context/SnackbarContext';
import { useCloudAccount, useCloudStatus } from '@/hooks/useCloudAccount';
import { useCloudAiBlockedForAge } from '@/hooks/useCloudAiAge';
import { useCloudLink } from '@/hooks/useCloudLink';
import { useCloudState } from '@/hooks/useCloudState';
import { useCountdown } from '@/hooks/useCountdown';
import { usePremium } from '@/hooks/usePremium';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import {
  addSignInMethod,
  agreeToCloudConsent,
  deleteCloudAccount,
  disconnectAssistant,
  openConnectWindow,
  removeCloudPhone,
  removeSignInMethod,
} from '@/services/cloud/cloudAccount';
import { asCloudError, type CloudError } from '@/services/cloud/cloudClient';
import { leaveCloud } from '@/services/cloud/leaveCloud';
import { MINIMUM_CLOUD_AI_AGE } from '@/utils/ageGate';
import { CONNECT_WINDOW_MINUTES } from '@/utils/cloud/apiContract';
import { connectionKeys, hasNewConnection } from '@/utils/cloudConnections';
import { inBackground } from '@/utils/inBackground';

type CloudSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function CloudSettingsModal({ visible, onClose }: CloudSettingsModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { showSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const state = useCloudState();
  const isOn = state !== null;
  const { step, failure: linkFailure, start, connect } = useCloudLink();
  const status = useCloudStatus(visible);
  const [awaitedSince, setAwaitedSince] = useSubModalState<string[] | null>(visible, null);
  const account = useCloudAccount(visible && isOn, awaitedSince);
  const isConnectOpen = awaitedSince !== null && !hasNewConnection(account.data, awaitedSince);
  const premium = usePremium({ load: visible });
  const isUnderAge = useCloudAiBlockedForAge(visible);
  const [isDialogOpen, setDialogOpen] = useSubModalVisibility(visible);
  const [dialog, setDialog] = useState<CloudDialog>({ name: 'consent' });
  const [isPremiumOpen, setPremiumOpen] = useSubModalVisibility(visible);
  const [isBusy, setBusy] = useState(false);
  const [actionFailure, setActionFailure] = useState<CloudError | null>(null);
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const isLinking = step.name === 'signingIn' || step.name === 'connecting';
  const { phase } = premium.view;
  const isSubscriber = phase === 'active' || phase === 'exhausted';
  const canOfferCloud = premium.view.canSubscribeCloud && status.data?.accepting !== false;
  const accountFailure =
    account.error && !state?.hasLapsed ? asCloudError(account.error, 'cloud.account') : null;
  const failure = isOn ? (actionFailure ?? accountFailure) : linkFailure;

  const ask = (next: CloudDialog) => {
    setDialog(next);
    setDialogOpen(true);
  };

  const showTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });

  const act = async (context: string, action: () => Promise<void>) => {
    setActionFailure(null);
    setBusy(true);

    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ['cloud'] });
    } catch (error) {
      setActionFailure(asCloudError(error, context));
      showTop();
    } finally {
      setBusy(false);
    }
  };

  useCountdown(CONNECT_WINDOW_MINUTES * 60, isConnectOpen, () => setAwaitedSince(null));

  const connectApp = () =>
    act('cloud.connectApp', async () => {
      await openConnectWindow();
      setAwaitedSince(connectionKeys(account.data));
    });

  const confirm = () => {
    switch (dialog.name) {
      case 'consent':
        if (isOn) {
          return act('cloud.agree', agreeToCloudConsent);
        }

        showTop();

        return inBackground(start(), 'cloud.start');
      case 'removePhone':
        return act('cloud.removePhone', () => removeCloudPhone(dialog.phone.id));
      case 'disconnect':
        return act('cloud.disconnect', () => disconnectAssistant(dialog.assistant.id));
      case 'removeSignIn':
        return act('cloud.removeSignIn', () => removeSignInMethod(dialog.method));
      case 'turnOff':
        return act('cloud.turnOff', leaveCloud);
      case 'delete':
        return act('cloud.delete', async () => {
          await deleteCloudAccount();
          showSnackbar('success', t('cloud.delete.done'));
        });
    }
  };

  const addSignIn = () =>
    act('cloud.addSignIn', async () => {
      const added = await addSignInMethod();

      if (added) {
        showSnackbar('success', t('cloud.signIn.added', { provider: providerName(added) }));
      }
    });

  const renderFooter = () => {
    if (isOn || step.name === 'choosingPhone') {
      return undefined;
    }

    if (isUnderAge) {
      return (
        <Text accessibilityRole="alert" className="text-center text-sm text-text-secondary">
          {t('common.ageGate.cloudAi', { age: MINIMUM_CLOUD_AI_AGE })}
        </Text>
      );
    }

    const progress = isLinking ? (
      <View className="flex-row items-center justify-center gap-3" accessibilityLiveRegion="polite">
        <ActivityIndicator color={theme.colors.accent.primary} />
        <Text className="min-w-0 shrink text-sm text-text-secondary">
          {step.name === 'signingIn' ? t('cloud.link.signingIn') : t('cloud.link.connecting')}
        </Text>
      </View>
    ) : null;

    if (!isSubscriber) {
      return (
        <View className="gap-3">
          {progress}
          <Button
            label={canOfferCloud ? t('cloud.intro.seePlans') : t('cloud.intro.getIron')}
            variant="accent"
            size="lg"
            width="full"
            loading={phase === 'loading'}
            disabled={isLinking}
            onPress={() => setPremiumOpen(true)}
          />
          <TextButton
            label={t('cloud.intro.signIn')}
            align="center"
            disabled={isLinking || phase === 'loading'}
            onPress={() => ask({ name: 'consent' })}
          />
        </View>
      );
    }

    return (
      <View className="gap-3">
        {progress}
        <Button
          label={t('cloud.intro.cta')}
          variant="accent"
          size="lg"
          width="full"
          disabled={isLinking}
          onPress={() => ask({ name: 'consent' })}
        />
      </View>
    );
  };

  const renderBody = () => {
    if (state) {
      return (
        <CloudAccountPanel
          state={state}
          account={account.data}
          isLoading={account.isLoading}
          isBusy={isBusy}
          offeredProviders={status.data?.providers.map(({ id }) => id) ?? []}
          isConnectOpen={isConnectOpen}
          onConnectApp={() => inBackground(connectApp(), 'cloud.connectApp')}
          onAsk={ask}
          onReviewConsent={() => ask({ name: 'consent' })}
          onAddSignIn={() => inBackground(addSignIn(), 'cloud.addSignIn')}
        />
      );
    }

    if (step.name === 'choosingPhone') {
      return (
        <ChooseReplacedPhone
          phones={step.phones}
          onReplace={(phoneId) => inBackground(connect(step.signedIn, phoneId), 'cloud.replace')}
        />
      );
    }

    return <CloudIntro hasCloudPlan={premium.view.hasCloudPlan} />;
  };

  const { title, message, confirmLabel, cancelLabel, variant } = cloudDialogCopy(t, dialog);
  const hasNoRoom = !isOn && isSubscriber && status.data?.accepting === false;

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('cloud.title')}
      footer={renderFooter()}
      scrollViewRef={scrollRef}
    >
      <View className="gap-6 px-5 pb-6 pt-3">
        {failure ? (
          <InfoCard
            variant="warning"
            icon={AlertTriangle}
            label={t('cloud.errors.title')}
            message={cloudFailureText(t, failure, isOn)}
            expandable={false}
          />
        ) : null}
        {hasNoRoom && !failure ? (
          <Text className="text-base text-text-primary">{t('cloud.intro.noRoom')}</Text>
        ) : null}
        {renderBody()}
        <ConfirmationModal
          visible={isDialogOpen}
          onClose={() => setDialogOpen(false)}
          onConfirm={confirm}
          title={title}
          message={message}
          confirmLabel={confirmLabel}
          cancelLabel={cancelLabel}
          variant={variant}
          isLoading={isBusy}
          scrollable
        />
        <PremiumModal
          visible={isPremiumOpen}
          onClose={() => setPremiumOpen(false)}
          offerCloud={canOfferCloud}
          initialPlan="cloud"
        />
      </View>
    </FullScreenModal>
  );
}
