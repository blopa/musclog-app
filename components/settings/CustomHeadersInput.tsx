import { Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import { SecretInput } from '@/components/theme/SecretInput';
import { TextInput } from '@/components/theme/TextInput';
import { useKeyedState } from '@/hooks/useKeyedState';
import type { CustomHeader } from '@/utils/customHeaders';

type CustomHeadersInputProps = {
  headers: CustomHeader[];
  onChange: (headers: CustomHeader[]) => void;
  error?: string;
};

type RowKeysState = {
  nextId: number;
  keys: string[];
};

export function CustomHeadersInput({ headers, onChange, error }: CustomHeadersInputProps) {
  const { t } = useTranslation();
  const [rowState, setRowState] = useKeyedState<RowKeysState>(
    (previous) => {
      if (!previous) {
        return {
          nextId: headers.length,
          keys: headers.map((_, index) => `header-${index}`),
        };
      }

      const prev = previous.value;
      if (prev.keys.length === headers.length) {
        return prev;
      }

      if (headers.length > prev.keys.length) {
        const added = headers.length - prev.keys.length;
        return {
          nextId: prev.nextId + added,
          keys: [
            ...prev.keys,
            ...Array.from({ length: added }, (_, i) => `header-${prev.nextId + i}`),
          ],
        };
      }

      return {
        nextId: prev.nextId,
        keys: prev.keys.slice(0, headers.length),
      };
    },
    [headers]
  );

  const updateHeader = (index: number, patch: Partial<CustomHeader>) => {
    onChange(headers.map((header, i) => (i === index ? { ...header, ...patch } : header)));
  };

  const removeHeader = (index: number) => {
    setRowState((prev) => ({
      nextId: prev.nextId,
      keys: prev.keys.filter((_, i) => i !== index),
    }));
    onChange(headers.filter((_, i) => i !== index));
  };

  const addHeader = () => {
    setRowState((prev) => ({
      nextId: prev.nextId + 1,
      keys: [...prev.keys, `header-${prev.nextId}`],
    }));
    onChange([...headers, { name: '', value: '' }]);
  };

  const keys =
    rowState.keys.length >= headers.length
      ? rowState.keys
      : [
          ...rowState.keys,
          ...headers.slice(rowState.keys.length).map((_, offset) => `header-fallback-${offset}`),
        ];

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
        <View key={keys[index]} className="flex-col gap-2">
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
