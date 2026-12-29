import { Bot } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { IconBadge } from 'platework/src/components/IconBadge';
import { SecretInput } from 'platework/src/components/SecretInput';
import { TextInput } from 'platework/src/components/TextInput';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { CustomHeadersInput } from '@/components/settings/CustomHeadersInput';
import {
  ProviderCard,
  ProviderCardBlock,
  ProviderCardHint,
  ProviderSaveButton,
} from '@/components/settings/ProviderCard';
import { settingEntry, SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  type CustomHeaderDraft,
  type CustomHeaderProblem,
  findCustomHeaderProblem,
  parseCustomHeaders,
  serializeCustomHeaders,
  toCustomHeaderDraft,
} from '@/utils/customHeaders';
import { inBackground } from '@/utils/inBackground';

const CUSTOM_HEADER_ERROR_KEYS = {
  name: 'settings.aiSettings.customHeaders.errorName',
  reserved: 'settings.aiSettings.customHeaders.errorReserved',
  repeated: 'settings.aiSettings.customHeaders.errorRepeated',
  value: 'settings.aiSettings.customHeaders.errorValue',
} as const satisfies Record<CustomHeaderProblem, string>;

type LocalLlmSettingsSectionProps = {
  enabled: boolean;
  onToggle: (value: boolean) => void;
  requestConsent: (provider: 'local', onConfirm: () => void) => Promise<void>;
};

export function LocalLlmSettingsSection({
  enabled,
  onToggle,
  requestConsent,
}: LocalLlmSettingsSectionProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const settings = useSettings();

  const resolvedApiKey = settings.localLlmApiKey ?? '';
  const resolvedHeaders = settings.localLlmHeaders ?? '';
  const resolvedModel = settings.localLlmModel;
  const resolvedBaseUrl = settings.localLlmBaseUrl;

  const [localApiKey, setLocalApiKey] = useKeyedState<string>(
    () => resolvedApiKey,
    [resolvedApiKey]
  );
  const [localModel, setLocalModel] = useKeyedState<string>(() => resolvedModel, [resolvedModel]);
  const [localBaseUrl, setLocalBaseUrl] = useKeyedState<string>(
    () => resolvedBaseUrl,
    [resolvedBaseUrl]
  );
  const [localHeaders, setLocalHeaders] = useKeyedState<CustomHeaderDraft[]>(
    () => parseCustomHeaders(resolvedHeaders).map(toCustomHeaderDraft),
    [resolvedHeaders]
  );
  const [customHeaderProblem, setCustomHeaderProblem] = useState<CustomHeaderProblem | null>(null);

  const handleCustomHeadersChange = (headers: CustomHeaderDraft[]) => {
    setLocalHeaders(headers);
    setCustomHeaderProblem(null);
  };

  const hasChanges =
    localApiKey !== resolvedApiKey ||
    serializeCustomHeaders(localHeaders) !== resolvedHeaders ||
    localModel !== resolvedModel ||
    localBaseUrl !== resolvedBaseUrl;

  const saveLocalLlmConfig = () => {
    inBackground(
      SettingsService.setSettings([
        settingEntry(SETTINGS.localLlmApiKey, localApiKey),
        settingEntry(SETTINGS.localLlmHeaders, serializeCustomHeaders(localHeaders)),
        settingEntry(SETTINGS.localLlmModel, localModel),
        settingEntry(SETTINGS.localLlmBaseUrl, localBaseUrl),
      ]),
      'AISettingsModal.saveLocalLlmConfig'
    );
  };

  const handleSave = () => {
    const problem = findCustomHeaderProblem(localHeaders);
    setCustomHeaderProblem(problem);

    if (problem) {
      return;
    }

    if (enabled) {
      inBackground(requestConsent('local', saveLocalLlmConfig), 'AISettingsModal.consent.request');
    } else {
      saveLocalLlmConfig();
    }
  };

  return (
    <ProviderCard
      title={t('settings.aiSettings.localLlmIntegration')}
      toggle={{
        key: 'enable-local-llm',
        label: t('settings.aiSettings.enableLocalLlm'),
        value: enabled,
        onValueChange: (value: boolean) => {
          if (value) {
            inBackground(
              requestConsent('local', () => onToggle(true)),
              'AISettingsModal.consent.request'
            );
          } else {
            onToggle(false);
          }
        },
        icon: (
          <IconBadge
            icon={Bot}
            color={theme.colors.status.success}
            backgroundColor={theme.colors.tint.success20}
          />
        ),
      }}
    >
      <ProviderCardBlock className="w-full items-center">
        <Button
          label={t('settings.aiSettings.localLlmHelp')}
          onPress={() => {
            Linking.openURL('https://ollama.com/blog/openai-compatibility').catch(() => {});
          }}
          size="sm"
          width="full"
          variant="outline"
        />
      </ProviderCardBlock>

      <ProviderCardBlock>
        <View className="mb-4 gap-4">
          <TextInput
            label={t('settings.aiSettings.localLlmBaseUrl')}
            value={localBaseUrl}
            onChangeText={setLocalBaseUrl}
            placeholder="http://localhost:11434/v1"
          />
          <TextInput
            label={t('settings.aiSettings.localLlmModel')}
            value={localModel}
            onChangeText={setLocalModel}
            placeholder="llama3"
          />
        </View>

        <SecretInput
          label={t('settings.aiSettings.localLlmApiKey')}
          value={localApiKey}
          onChangeText={setLocalApiKey}
          placeholder={t('settings.aiSettings.apiKeyPlaceholder')}
        />
        <ProviderCardHint>{t('settings.aiSettings.localLlmApiKeyHelper')}</ProviderCardHint>

        <CustomHeadersInput
          headers={localHeaders}
          onChange={handleCustomHeadersChange}
          error={customHeaderProblem ? t(CUSTOM_HEADER_ERROR_KEYS[customHeaderProblem]) : undefined}
        />

        <ProviderSaveButton dirty={hasChanges} onPress={handleSave} />
      </ProviderCardBlock>
    </ProviderCard>
  );
}
