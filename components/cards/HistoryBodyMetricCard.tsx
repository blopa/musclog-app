import { TrendingDown, TrendingUp } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { SkinTag } from 'platework/src/components/SkinTag';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated, tiltFor, type ToneName } from 'platework/src/theme/skin';
import { ComponentType } from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export type HistoryEntry = {
  id: string;
  date: string;
  value: string;
  change: string | null;
  changeType: 'down' | 'up' | null;
  note: string;
  icon: ComponentType<{ size: number; color: string }>;
  iconColor: string;
  iconBg: string;
  opacity?: number;
  isBaseline?: boolean;
};

const STICKER_TONES = ['cyan', 'yellow', 'pink'] as const;

function stickerToneFor(index: number, isBaseline?: boolean): ToneName {
  if (index === 0) {
    return 'lilac';
  }

  if (isBaseline) {
    return 'dark';
  }

  return STICKER_TONES[Math.max(0, index - 1) % STICKER_TONES.length];
}

export function HistoryBodyMetricCard({
  entry,
  index = 0,
}: {
  entry: HistoryEntry;
  index?: number;
}) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const changeTone = entry.changeType === 'down' ? 'primary' : 'warning';
  const changeInk = useSkinInk(changeTone);
  const fallbackChangeColor =
    entry.changeType === 'down' ? theme.colors.accent.primary : theme.colors.status.warning;
  const changeColor = changeInk ?? fallbackChangeColor;
  const IconComponent = entry.icon;

  const renderChangeBadge = () => {
    if (!entry.change) {
      return null;
    }

    if (plated) {
      return (
        <SkinBox tone={changeTone} className="flex-row items-center gap-1 rounded-tag px-2.5 py-1">
          {entry.changeType === 'down' ? (
            <TrendingDown size={14} color={changeColor} />
          ) : (
            <TrendingUp size={14} color={changeColor} />
          )}
          <Text
            className="text-xs font-semibold tabular-nums"
            style={[displayFont, { color: changeColor }]}
          >
            {entry.change}
          </Text>
        </SkinBox>
      );
    }

    return (
      <View
        className="flex-row items-center rounded-tag px-2.5 py-1"
        style={{
          backgroundColor:
            entry.changeType === 'down' ? theme.colors.tint.primary20 : theme.colors.tint.warning10,
        }}
      >
        {entry.changeType === 'down' ? (
          <TrendingDown size={14} color={theme.colors.accent.primary} />
        ) : (
          <TrendingUp size={14} color={theme.colors.status.warning} />
        )}
        <Text
          className="ml-1 text-xs font-semibold"
          style={{
            color:
              entry.changeType === 'down'
                ? theme.colors.accent.primary
                : theme.colors.status.warning,
          }}
        >
          {entry.change}
        </Text>
      </View>
    );
  };

  const renderNote = () => {
    if (!plated) {
      return <Text className="text-[10px] font-medium text-text-tertiary">{entry.note}</Text>;
    }

    if (entry.change) {
      return (
        <Text className="text-[10px] font-semibold text-text-secondary" style={displayFont}>
          {entry.note}
        </Text>
      );
    }

    return (
      <SkinTag
        label={entry.note}
        tone={entry.isBaseline ? 'neutral' : 'info'}
        className="rounded-tag px-2 py-0.5"
        textClassName="text-[10px] font-bold"
      />
    );
  };

  return (
    <View style={{ opacity: plated ? 1 : entry.opacity || 1 }}>
      <GenericCard variant="flat">
        <View className="flex-row items-center justify-between p-5">
          <View className="flex-1 flex-row items-center gap-4">
            <Sticker
              size={40}
              tilt={tiltFor(index)}
              tone={stickerToneFor(index, entry.isBaseline)}
              flatClassName="h-10 w-10 items-center justify-center rounded-full"
              flatStyle={{ backgroundColor: entry.iconBg }}
              flatInk={entry.iconColor}
            >
              {(ink) => <IconComponent size={theme.iconSize.xl} color={ink} />}
            </Sticker>
            <View className="flex-1">
              <Text className="mb-1 text-xs font-medium text-text-secondary">{entry.date}</Text>
              <Text
                className="text-xl font-bold tabular-nums text-text-primary"
                style={displayFont}
              >
                {entry.value}
              </Text>
            </View>
          </View>
          <View className="items-end gap-1">
            {renderChangeBadge()}
            {renderNote()}
          </View>
        </View>
      </GenericCard>
    </View>
  );
}
