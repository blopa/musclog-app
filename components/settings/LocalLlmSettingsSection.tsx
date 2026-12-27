import { Bot } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { CustomHeadersInput } from '@/components/settings/CustomHeadersInput';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { IconBadge } from '@/components/theme/IconBadge';
import { SecretInput } from '@/components/theme/SecretInput';
import { TextInput } from '@/components/theme/TextInput';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { settingEntry, SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  type CustomHeader,
  type CustomHeaderProblem,
  findCustomHeaderProblem,
  parseCustomHeaders,
  serializeCustomHeaders,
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
  const resolvedModel = settings.localLlmModel ?? 'llama3';
  const resolvedBaseUrl = settings.localLlmBaseUrl ?? 'http://localhost:11434/v1';

  const [localApiKey, setLocalApiKey] = useKeyedState<string>(
    () => resolvedApiKey,
    [resolvedApiKey]
  );
  const [localModel, setLocalModel] = useKeyedState<string>(() => resolvedModel, [resolvedModel]);
  const [localBaseUrl, setLocalBaseUrl] = useKeyedState<string>(
    () => resolvedBaseUrl,
    [resolvedBaseUrl]
  );
  const [localHeaders, setLocalHeaders] = useKeyedState<CustomHeader[]>(
    () => parseCustomHeaders(resolvedHeaders),
    [resolvedHeaders]
  );
  const [customHeaderProblem, setCustomHeaderProblem] = useState<CustomHeaderProblem | null>(null);

  const handleCustomHeadersChange = (headers: CustomHeader[]) => {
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
    <View>
      <Text
        className="mb-2 px-5 text-xs font-semibold"
        style={{ color: theme.colors.accent.primary }}
      >
        {t('settings.aiSettings.localLlmIntegration')}
      </Text>

      <ToggleInput
        items={[
          {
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
          },
        ]}
      />

      {enabled ? (
        <SkinBox
          style={{
            backgroundColor: theme.colors.background.card,
            borderRadius: theme.borderRadius.lg,
            borderWidth: theme.borderWidth.thin,
            borderColor: theme.colors.border.light,
            overflow: 'hidden',
          }}
        >
          <View
            className="w-full items-center"
            style={{
              padding: theme.spacing.padding.base,
              borderBottomWidth: theme.borderWidth.thin,
              borderBottomColor: theme.colors.border.light,
            }}
          >
            <Button
              label={t('settings.aiSettings.localLlmHelp')}
              onPress={() => {
                Linking.openURL('https://ollama.com/blog/openai-compatibility').catch(() => {});
              }}
              size="sm"
              width="full"
              variant="outline"
            />
          </View>

          <View
            style={{
              padding: theme.spacing.padding.base,
              borderBottomWidth: theme.borderWidth.thin,
              borderBottomColor: theme.colors.border.light,
            }}
          >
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
            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.text.tertiary,
                marginTop: theme.spacing.padding.sm,
                marginLeft: theme.spacing.padding.xs,
              }}
            >
              {t('settings.aiSettings.localLlmApiKeyHelper')}
            </Text>

            <CustomHeadersInput
              headers={localHeaders}
              onChange={handleCustomHeadersChange}
              error={
                customHeaderProblem ? t(CUSTOM_HEADER_ERROR_KEYS[customHeaderProblem]) : undefined
              }
            />

            <View className="mb-2 mt-3">
              <Button
                label={hasChanges ? t('settings.aiSettings.save') : t('settings.aiSettings.saved')}
                onPress={handleSave}
                disabled={!hasChanges}
                size="sm"
                width="full"
                variant={hasChanges ? 'accent' : 'outline'}
              />
            </View>
          </View>

          <View className="flex-row items-center justify-between p-4">
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-medium text-text-primary">
                {t('settings.aiSettings.localLlmModel')}
              </Text>
              <Text
                className="text-xs text-accent-primary"
                style={{
                  marginTop: theme.spacing.padding.xsHalf,
                }}
              >
                {localModel}
              </Text>
            </View>
          </View>
        </SkinBox>
      ) : null}
    </View>
  );
}
