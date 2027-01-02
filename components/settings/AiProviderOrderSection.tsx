import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { IconButton } from 'platework/src/components/IconButton';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SETTING_ROWS } from '@/constants/settingRows';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { isDefaultAiProviderOrder, moveAiProvider } from '@/utils/aiProviderOrder';
import { handleError } from '@/utils/handleError';

export function AiProviderOrderSection() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { aiProviderPriority, aiUsableProviders, aiFallback } = useSettings();

  if (aiUsableProviders.length < 2) {
    return null;
  }

  const save = (order: readonly string[]) => {
    SettingsService.set(SETTINGS.aiProviderOrder, order.join(',')).catch((error) =>
      handleError(error, 'AiProviderOrderSection.order')
    );
  };

  const move = (provider: (typeof aiUsableProviders)[number], direction: -1 | 1) =>
    save(moveAiProvider(aiProviderPriority, provider, direction, aiUsableProviders));

  return (
    <View className="gap-3">
      <Text className="px-5 text-xs font-semibold" style={{ color: theme.colors.accent.primary }}>
        {t('settings.aiSettings.order.title')}
      </Text>
      <Text className="px-5 text-xs" style={{ color: theme.colors.text.tertiary }}>
        {t('settings.aiSettings.order.description')}
      </Text>
      <View className="gap-2">
        {aiUsableProviders.map((provider, index) => {
          const name = t(`settings.aiSettings.order.providers.${provider}`);

          return (
            <SkinBox
              key={provider}
              className="flex-row items-center gap-3 rounded-card bg-bg-card px-4 py-2"
            >
              <Text
                className="w-6 text-base font-semibold tabular-nums"
                style={{ color: theme.colors.accent.primary }}
              >
                {index + 1}
              </Text>
              <Text
                className="min-w-0 flex-1 text-base font-semibold"
                style={{ color: theme.colors.text.primary }}
              >
                {name}
              </Text>
              <IconButton
                icon={ChevronUp}
                size="sm"
                variant="ghost"
                disabled={index === 0}
                accessibilityLabel={t('settings.aiSettings.order.moveUp', { provider: name })}
                onPress={() => move(provider, -1)}
              />
              <IconButton
                icon={ChevronDown}
                size="sm"
                variant="ghost"
                disabled={index === aiUsableProviders.length - 1}
                accessibilityLabel={t('settings.aiSettings.order.moveDown', { provider: name })}
                onPress={() => move(provider, 1)}
              />
            </SkinBox>
          );
        })}
      </View>
      {isDefaultAiProviderOrder(aiProviderPriority) ? null : (
        <Button
          label={t('settings.aiSettings.order.reset')}
          onPress={() => save([])}
          size="sm"
          width="full"
          variant="outline"
        />
      )}
      <ToggleInput
        items={[
          {
            key: 'ai-fallback',
            label: t(SETTING_ROWS.aiFallback.titleKey),
            subtitle: t(SETTING_ROWS.aiFallback.descriptionKey),
            value: aiFallback,
            onValueChange: (value: boolean) => {
              SettingsService.set(SETTINGS.aiFallback, value).catch((error) =>
                handleError(error, 'AiProviderOrderSection.fallback')
              );
            },
          },
        ]}
      />
    </View>
  );
}
