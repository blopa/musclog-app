import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';

export function PlatedBalanceScoreRow({
  score,
  outOfLabel,
  bandLabel,
  bandColor,
  children,
}: {
  score: number;
  outOfLabel: string;
  bandLabel: string;
  bandColor: string;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const { tones } = usePlatedSkin();
  const displayFont = useDisplayFont();
  const { formatInteger } = useFormatAppNumber();
  const { ink, inkSoft } = tones.primary;

  return (
    <View className="flex-row flex-wrap items-center gap-3 p-3">
      <SkinSurface
        tone="primary"
        plate="sm"
        radius={theme.borderRadius.inner}
        faceClassName="items-center justify-center px-3 py-2"
        style={{ minWidth: theme.size['24'], transform: [{ rotate: '-3deg' }] }}
      >
        <Text className="pr-1 text-4xl tabular-nums" style={[{ color: ink }, displayFont]}>
          {formatInteger(Math.round(score))}
        </Text>
        <Text className="text-xs font-semibold" style={{ color: inkSoft }}>
          {outOfLabel}
        </Text>
      </SkinSurface>

      <View className="min-w-0 grow basis-[150px] gap-1">
        <Text className="pr-1 text-lg font-semibold" style={[{ color: bandColor }, displayFont]}>
          {bandLabel}
        </Text>
        {children}
      </View>
    </View>
  );
}
