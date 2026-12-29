import { MessageSquare } from 'lucide-react-native';
import { isPlated } from 'platework/src/theme/skin';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { useUnreadChatMessages } from '@/hooks/useUnreadChatMessages';

type CoachUnreadBadgeIconProps = {
  color: string;
  size: number;
  strokeWidth: number;
};

export function CoachUnreadBadgeIcon({ color, size, strokeWidth }: CoachUnreadBadgeIconProps) {
  const unreadChatMessages = useUnreadChatMessages();
  const { skin } = useTheme();

  return (
    <View className="relative">
      <MessageSquare size={size} color={color} strokeWidth={strokeWidth} />
      {unreadChatMessages > 0 ? (
        <View
          className="absolute -right-1.5 -top-1.5 h-4 w-4 items-center justify-center rounded-full bg-status-error"
          style={{
            minWidth: 14,
            minHeight: 14,
            ...(isPlated(skin)
              ? { borderWidth: skin.outline.regular, borderColor: skin.outlineColor }
              : {}),
          }}
        >
          <Text className="text-[10px] font-bold leading-none text-text-on-accent">
            {unreadChatMessages > 9 ? '9+' : unreadChatMessages}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
