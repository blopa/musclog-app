import { Trash2 } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { IconButton } from 'platework/src/components/IconButton';
import { SecretInput } from 'platework/src/components/SecretInput';
import { TextInput } from 'platework/src/components/TextInput';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  type CustomHeader,
  type CustomHeaderDraft,
  toCustomHeaderDraft,
} from '@/utils/customHeaders';

type CustomHeadersInputProps = {
  headers: CustomHeaderDraft[];
  onChange: (headers: CustomHeaderDraft[]) => void;
  error?: string;
};

export function CustomHeadersInput({ headers, onChange, error }: CustomHeadersInputProps) {
  const { t } = useTranslation();

  const updateHeader = (index: number, patch: Partial<CustomHeader>) => {
    onChange(headers.map((header, i) => (i === index ? { ...header, ...patch } : header)));
  };

  const removeHeader = (index: number) => {
    onChange(headers.filter((_, i) => i !== index));
  };

  const addHeader = () => {
    onChange([...headers, toCustomHeaderDraft({ name: '', value: '' })]);
  };

  return (
    <View className="flex-col gap-3">
      <View className="flex-col gap-1">
        <Text className="text-base font-semibold text-text-primary">
          {t('settings.aiSettings.customHeaders.title')}
        </Text>
        <Text className="text-sm text-text-tertiary">
          {t('settings.aiSettings.customHeaders.helper')}
        </Text>
      </View>

      {headers.map((header, index) => (
        <View key={header.id} className="flex-col gap-2">
          <View className="flex-row items-end gap-2">
            <View className="min-w-0 flex-1">
              <TextInput
                label={t('settings.aiSettings.customHeaders.name')}
                placeholder="CF-Access-Client-Id"
                value={header.name}
                autoCapitalize="none"
                onChangeText={(name) => updateHeader(index, { name })}
              />
            </View>
            <IconButton
              icon={Trash2}
              size="md"
              variant="ghost"
              accessibilityLabel={t('settings.aiSettings.customHeaders.remove')}
              onPress={() => removeHeader(index)}
            />
          </View>
          <SecretInput
            label={t('settings.aiSettings.customHeaders.value')}
            value={header.value}
            onChangeText={(value) => updateHeader(index, { value })}
          />
        </View>
      ))}

      <Button
        label={t('settings.aiSettings.customHeaders.add')}
        variant="outline"
        size="sm"
        width="full"
        onPress={addHeader}
      />

      {error ? <Text className="text-sm text-status-error">{error}</Text> : null}
    </View>
  );
}
