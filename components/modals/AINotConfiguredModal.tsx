import { Bot, Download, KeyRound, Settings2, Sparkles, Wand2 } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { Sticker } from 'platework/src/skin/Sticker';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { SmartRoutingCheckbox } from '@/components/localModels/SmartRoutingCheckbox';
import { useSmartRoutingAddOn } from '@/components/localModels/useSmartRoutingAddOn';
import { PremiumModal } from '@/components/modals/PremiumModal';
import { useOnDeviceStatus } from '@/hooks/useOnDeviceStatus';
import { usePremium } from '@/hooks/usePremium';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { localModelStore } from '@/services/localModels/modelStore';
import { disableOnDeviceAi } from '@/services/onDeviceAiSetup';
import { DEFAULT_LOCAL_MODEL_SELECTION } from '@/utils/localModels/install';
import type { OnDeviceStatusState } from '@/utils/onDeviceStatus';

import { FullScreenModal } from './FullScreenModal';

const NOT_READY_MESSAGE_KEYS: Record<Exclude<OnDeviceStatusState, 'ready'>, string> = {
  needsDownload: 'onDeviceAi.notReady.message.needsDownload',
  downloading: 'onDeviceAi.notReady.message.downloading',
  downloadFailed: 'onDeviceAi.notReady.message.downloadFailed',
  appleOff: 'onDeviceAi.notReady.message.appleOff',
  appleNotReady: 'onDeviceAi.notReady.message.appleNotReady',
  appleNotEligible: 'onDeviceAi.notReady.message.appleNotEligible',
  unsupported: 'onDeviceAi.notReady.message.unsupported',
};

type AINotConfiguredModalProps = {
  visible: boolean;
  onClose: () => void;
  onOpenAISettings?: () => void;
  variant?: 'notConfigured' | 'localNotReady';
};

export function AINotConfiguredModal({
  visible,
  onClose,
  onOpenAISettings,
  variant = 'notConfigured',
}: AINotConfiguredModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const premium = usePremium();
  const status = useOnDeviceStatus();
  const smartRouting = useSmartRoutingAddOn();
  const notReady = variant === 'localNotReady';
  const [premiumVisible, setPremiumVisible] = useSubModalVisibility(visible);

  const premiumButton = premium.enabled ? (
    <Button
      label={t('ai.notConfiguredModal.premium')}
      variant="accent"
      width="full"
      onPress={() => setPremiumVisible(true)}
      icon={Sparkles}
    />
  ) : null;

  const settingsFooter = onOpenAISettings ? (
    <View className="gap-3">
      <Button
        label={t('ai.notConfiguredModal.openSettings')}
        variant="gradientCta"
        width="full"
        onPress={() => {
          onOpenAISettings();
          onClose();
        }}
        icon={KeyRound}
      />
      <Button
        label={t('ai.notConfiguredModal.notNow')}
        variant="outline"
        width="full"
        onPress={onClose}
      />
    </View>
  ) : (
    <Button label={t('common.close')} variant="accent" width="full" onPress={onClose} />
  );

  const notReadyFooter = (
    <View className="gap-3">
      {status.state === 'needsDownload' || status.state === 'downloadFailed' ? (
        <>
          <SmartRoutingCheckbox addOn={smartRouting} />
          <Button
            label={t('onDeviceAi.notReady.download')}
            variant="accent"
            width="full"
            icon={Download}
            onPress={() => {
              void localModelStore.start(DEFAULT_LOCAL_MODEL_SELECTION);
              smartRouting.download();
              onClose();
            }}
          />
        </>
      ) : null}
      {status.state === 'appleOff' ? (
        <Button
          label={t('onDeviceAi.notReady.openIosSettings')}
          variant="accent"
          width="full"
          icon={Settings2}
          onPress={() => void Linking.openSettings()}
        />
      ) : null}
      {onOpenAISettings ? (
        <Button
          label={t('onDeviceAi.notReady.openAiSettings')}
          variant="outline"
          width="full"
          icon={KeyRound}
          onPress={() => {
            onOpenAISettings();
            onClose();
          }}
        />
      ) : null}
      <Button
        label={t('onDeviceAi.notReady.chooseAnother')}
        variant="outline"
        width="full"
        onPress={async () => {
          await disableOnDeviceAi();
          onOpenAISettings?.();
          onClose();
        }}
      />
    </View>
  );

  const configuredFallback = premium.enabled ? (
    <View className="gap-3">
      {premiumButton}
      {settingsFooter}
    </View>
  ) : (
    settingsFooter
  );

  const footer = notReady ? notReadyFooter : configuredFallback;

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t(notReady ? 'onDeviceAi.notReady.title' : 'ai.notConfiguredModal.title')}
      subtitle={
        notReady && status.state !== 'ready'
          ? t(NOT_READY_MESSAGE_KEYS[status.state])
          : t('ai.notConfiguredModal.subtitle')
      }
      footer={footer}
    >
      <View className="justify-start px-5 pb-4 pt-3">
        <View pointerEvents="none" style={{ height: theme.spacing.padding['3xl'] }} />
        <View className="mb-6 items-center">
          <View className="relative">
            <Sticker
              size={104}
              tilt={-6}
              flatStyle={{
                width: 110,
                height: 110,
                borderRadius: 55,
                overflow: 'hidden',
                backgroundColor: theme.colors.tint.primary10,
                borderWidth: theme.borderWidth.thin,
                borderColor: theme.colors.border.light,
              }}
              flatInk={theme.colors.accent.primary}
            >
              {(ink) => <Bot size={theme.iconSize['3xl']} color={ink} strokeWidth={1.75} />}
            </Sticker>
            <View className="absolute -bottom-1 -right-1">
              <Sticker
                size={40}
                tone="lilac"
                tilt={8}
                flatClassName="h-10 w-10 items-center justify-center rounded-full border-2 bg-bg-card shadow-sm"
                flatStyle={{ borderColor: theme.colors.background.primary }}
                flatInk={theme.colors.status.purple}
              >
                {(ink) => <Wand2 size={20} color={ink} />}
              </Sticker>
            </View>
          </View>
        </View>

        <SkinBox
          style={{
            backgroundColor: theme.colors.background.card,
            borderRadius: theme.borderRadius['3xl'],
            borderWidth: theme.borderWidth.thin,
            borderColor: theme.colors.border.light,
            padding: theme.spacing.padding.xl,
            gap: theme.spacing.gap.lg,
          }}
        >
          <View className="flex-row gap-4">
            <Sticker
              size={48}
              tone="yellow"
              tilt={-4}
              flatStyle={{
                borderRadius: theme.borderRadius['card'],
                backgroundColor: theme.colors.tint.primary10,
              }}
              flatInk={theme.colors.accent.primary}
            >
              {(ink) => <KeyRound size={theme.iconSize.md} color={ink} />}
            </Sticker>
            <View className="flex-1 justify-center">
              <Text className="text-lg font-semibold leading-snug text-text-primary">
                {t('ai.notConfiguredModal.tipApiKey')}
              </Text>
              <Text className="mt-0.5 text-sm text-text-tertiary">
                {t('ai.providers.openAIGemini')}
              </Text>
            </View>
          </View>

          <View
            style={{
              height: theme.borderWidth.thin,
              backgroundColor: theme.colors.border.light,
              marginHorizontal: -theme.spacing.padding.xl,
            }}
          />

          <View className="flex-row gap-4">
            <Sticker
              size={48}
              tone="lilac"
              tilt={4}
              flatStyle={{
                borderRadius: theme.borderRadius['card'],
                backgroundColor: theme.colors.tint.purple13,
              }}
              flatInk={theme.colors.status.purple}
            >
              {(ink) => <Sparkles size={theme.iconSize.md} color={ink} />}
            </Sticker>
            <View className="flex-1 justify-center">
              <Text className="text-lg font-semibold leading-snug text-text-primary">
                {t('ai.notConfiguredModal.tipFeatures')}
              </Text>
              <Text className="mt-1 text-sm leading-relaxed text-text-secondary">
                {t('ai.settings.notConfigured')}
              </Text>
            </View>
          </View>
        </SkinBox>

        <View className="mt-4">
          <AiOutputNotice kind="settings" align="center" />
        </View>
      </View>
      <PremiumModal visible={premiumVisible} onClose={() => setPremiumVisible(false)} />
    </FullScreenModal>
  );
}
