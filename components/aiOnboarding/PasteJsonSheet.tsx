import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { Button } from '@/components/theme/Button';
import { TextInput } from '@/components/theme/TextInput';
import { useTheme } from '@/hooks/useTheme';

type PasteJsonSheetProps = {
  visible: boolean;
  onClose: () => void;
  onSubmit: (text: string) => void;
  error?: string | null;
  busy?: boolean;
  title?: string;
  subtitle?: string;
  placeholder?: string;
};

export function PasteJsonSheet({
  visible,
  onClose,
  onSubmit,
  error,
  busy = false,
  title,
  subtitle,
  placeholder,
}: PasteJsonSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [text, setText] = useState('');

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={title ?? t('aiOnboarding.external.paste.title')}
      subtitle={subtitle ?? t('aiOnboarding.external.paste.subtitle')}
      footer={
        <View className="gap-3">
          <Button
            label={t('aiOnboarding.external.paste.import')}
            variant="accent"
            width="full"
            disabled={!text.trim() || busy}
            loading={busy}
            onPress={() => onSubmit(text)}
          />
          <Button
            label={t('aiOnboarding.external.paste.fromClipboard')}
            variant="outline"
            width="full"
            disabled={busy}
            onPress={async () => setText(await Clipboard.getStringAsync())}
          />
        </View>
      }
    >
      <View className="gap-3">
        <TextInput
          label=""
          value={text}
          onChangeText={setText}
          editable={!busy}
          placeholder={placeholder ?? t('aiOnboarding.external.paste.placeholder')}
          multiline
          numberOfLines={8}
          autoCapitalize="none"
        />
        {error ? (
          <Text
            style={{ color: theme.colors.status.error, fontSize: theme.typography.fontSize.sm }}
          >
            {error}
          </Text>
        ) : null}
      </View>
    </BottomPopUp>
  );
}
