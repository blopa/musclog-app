import { SendHorizontal, Square } from 'lucide-react-native';
import { IconButton } from 'platework/src/components/IconButton';
import { TextInput } from 'platework/src/components/TextInput';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';

import { useTheme } from '@/hooks/useTheme';

type ChatComposerProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onCancel: () => void;
  sending: boolean;
};

const MAX_MESSAGE_CHARS = 2000;

export function ChatComposer({
  value,
  onChangeText,
  onSend,
  onCancel,
  sending,
}: ChatComposerProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <KeyboardStickyView>
      <View
        className="flex-row items-end gap-2 px-4 pb-3 pt-3"
        style={{
          backgroundColor: theme.colors.background.primary,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border.light,
        }}
      >
        <View className="flex-1">
          <TextInput
            label=""
            value={value}
            onChangeText={onChangeText}
            placeholder={t('aiOnboarding.chat.placeholder')}
            multiline
            numberOfLines={3}
            maxLength={MAX_MESSAGE_CHARS}
            editable={!sending}
          />
        </View>
        {sending ? (
          <IconButton
            icon={Square}
            accessibilityLabel={t('aiOnboarding.chat.stop')}
            onPress={onCancel}
          />
        ) : (
          <IconButton
            icon={SendHorizontal}
            accessibilityLabel={t('aiOnboarding.chat.send')}
            onPress={onSend}
            disabled={!value.trim()}
          />
        )}
      </View>
    </KeyboardStickyView>
  );
}
