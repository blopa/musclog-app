import { Lightbulb } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { Sticker } from 'platework/src/skin/Sticker';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function PlatedBalanceAdviceRow({ title, text }: { title?: string; text: string }) {
  const theme = useTheme();
  const cramped = useIsCramped();
  const displayFont = useDisplayFont();
  const { fill, ink } = usePlatedSkin().tones.yellow;

  return (
    <View className="flex-row items-center gap-3 p-3" style={{ backgroundColor: fill }}>
      {cramped ? null : (
        <Sticker tone="primary" tilt={3}>
          {(stickerInk) => (
            <Lightbulb size={theme.iconSize.md} color={stickerInk} strokeWidth={2.5} />
          )}
        </Sticker>
      )}
      <View className="min-w-0 flex-1 gap-0.5">
        {title ? (
          <Text className="pr-1 text-sm font-semibold" style={[{ color: ink }, displayFont]}>
            {title}
          </Text>
        ) : null}
        <Text className="text-xs font-medium leading-relaxed" style={{ color: ink }}>
          {text}
        </Text>
      </View>
    </View>
  );
}
