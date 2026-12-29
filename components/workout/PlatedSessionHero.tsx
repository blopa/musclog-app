import { Dumbbell, Weight } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { PlatedChip } from 'platework/src/skin/PlatedChip';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type PlatedSessionHeroProps = {
  eyebrow: string;
  title: string;
  description?: string | null;
  timer?: { value: string; label: string } | null;
  volume: string;
  setsDone?: string | null;
};

export function PlatedSessionHero({
  eyebrow,
  title,
  description,
  timer,
  volume,
  setsDone,
}: PlatedSessionHeroProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { tones } = usePlatedSkin();
  const { ink, inkSoft } = tones.primary;

  return (
    <SkinSurface
      tone="primary"
      plate="lg"
      plateTone="pink"
      outline="strong"
      outlineColor={tones.dark.outline}
      tier="slab"
      seed="session-hero"
      radius={theme.borderRadius.card}
      faceClassName="gap-3 px-5 py-6"
      decor={[
        { shape: 'sparks', tone: 'pink', anchor: 'topRight', x: 12, y: 8, size: 22 },
        { shape: 'squiggle', tone: 'cyan', anchor: 'bottomRight', x: 16, y: 10, size: 34 },
      ]}
    >
      <View className="gap-1">
        <Text className="text-sm font-semibold" style={{ color: inkSoft }}>
          {eyebrow}
        </Text>
        <Text
          accessibilityRole="header"
          className="pr-6 text-2xl font-bold"
          style={[{ color: ink }, displayFont]}
        >
          {title}
        </Text>
        {description ? (
          <Text className="text-sm" style={{ color: inkSoft }}>
            {description}
          </Text>
        ) : null}
      </View>
      {timer ? (
        <View>
          <Text className="pr-1 text-3xl tabular-nums" style={[{ color: ink }, displayFont]}>
            {timer.value}
          </Text>
          <Text className="text-xs font-semibold" style={{ color: inkSoft }}>
            {timer.label}
          </Text>
        </View>
      ) : null}
      <View className="flex-row flex-wrap gap-2 pb-2">
        <PlatedChip icon={Weight} label={volume} tone="cyan" />
        {setsDone ? <PlatedChip icon={Dumbbell} label={setsDone} tone="yellow" index={1} /> : null}
      </View>
    </SkinSurface>
  );
}
