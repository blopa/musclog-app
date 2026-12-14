import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, type ScrollViewInstance, Text, View } from 'react-native';

import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import { useTheme } from '@/hooks/useTheme';
import type { ChatMessage } from '@/utils/aiOnboarding/chatState';

type ChatTranscriptProps = {
  messages: ChatMessage[];
  sending: boolean;
};

export function ChatTranscript({ messages, sending }: ChatTranscriptProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const scrollRef = useRef<ScrollViewInstance>(null);

  return (
    <ScrollView
      ref={scrollRef}
      className="flex-1"
      contentContainerStyle={{ padding: 16, gap: 12 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
    >
      <Bubble role="assistant" text={t('aiOnboarding.chat.greeting')} />
      {messages.map((message) => (
        <Bubble
          key={message.id}
          role={message.role}
          text={message.text}
          notSent={message.status === 'unanswered'}
        />
      ))}
      {sending ? (
        <View className="flex-row items-center gap-2 px-1">
          <ThemedActivityIndicator size="small" color={theme.colors.text.secondary} />
          <Text style={{ color: theme.colors.text.secondary }}>
            {t('aiOnboarding.chat.thinking')}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function Bubble({
  role,
  text,
  notSent = false,
}: {
  role: ChatMessage['role'];
  text: string;
  notSent?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isUser = role === 'user';
  const ink = useSkinInk('success');

  return (
    <View style={{ alignItems: isUser ? 'flex-end' : 'flex-start' }}>
      <SkinBox
        tone={isUser ? 'success' : 'neutral'}
        className="rounded-card px-4 py-3"
        style={{
          maxWidth: '88%',
          backgroundColor: isUser
            ? theme.colors.accent.primary
            : theme.colors.background.cardElevated,
        }}
      >
        <Text
          selectable
          style={{
            color: isUser ? (ink ?? theme.colors.text.onAccent) : theme.colors.text.primary,
            fontSize: theme.typography.fontSize.base,
          }}
        >
          {text}
        </Text>
      </SkinBox>
      {notSent ? (
        <Text
          className="mt-1"
          style={{ color: theme.colors.status.error, fontSize: theme.typography.fontSize.xs }}
        >
          {t('aiOnboarding.chat.notSent')}
        </Text>
      ) : null}
    </View>
  );
}
