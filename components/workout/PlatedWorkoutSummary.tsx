import { Pencil } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import type { DecorPlacement } from 'platework/src/skin/decorTypes';
import { PlatedKey } from 'platework/src/skin/PlatedKey';
import { PlatedStatTile } from 'platework/src/skin/PlatedStatTile';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

const EDIT_KEY_FACE = 34;

const DECOR: DecorPlacement[] = [
  { shape: 'squiggle', tone: 'cyan', anchor: 'bottomRight', x: 18, y: 14, size: 44 },
  { shape: 'sparks', tone: 'pink', anchor: 'bottomRight', x: 78, y: 10, size: 22 },
];

type PlatedWorkoutSummaryProps = {
  duration: { value: string; suffix?: string };
  volume: string;
  volumeUnit: string;
  energy?: string;
  energyUnit: string;
  records?: string;
  onEditTime?: () => void;
  onEdit?: () => void;
};

export function PlatedWorkoutSummary({
  duration,
  volume,
  volumeUnit,
  energy,
  energyUnit,
  records,
  onEditTime,
  onEdit,
}: PlatedWorkoutSummaryProps) {
  const theme = useTheme();
  const { tones } = usePlatedSkin();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const { ink } = tones.primary;

  return (
    <View className="gap-3">
      <SkinSurface
        tone="primary"
        plate="lg"
        plateTone="pink"
        outline="strong"
        outlineColor={tones.dark.outline}
        tier="slab"
        seed="past-workout-summary"
        radius={theme.borderRadius.card}
        faceClassName="flex-row items-start gap-3 px-5 py-4"
        decor={DECOR}
      >
        <Pressable accessibilityRole="button" className="min-w-0 flex-1" onPress={onEditTime}>
          <Text className="text-sm font-semibold" style={{ color: ink }}>
            {t('workoutDetail.totalTime')}
          </Text>
          <View className="flex-row flex-wrap items-baseline gap-x-2">
            <Text
              className="pr-2 text-5xl font-bold tabular-nums"
              style={[{ color: ink }, displayFont]}
            >
              {duration.value}
            </Text>
            {duration.suffix ? (
              <Text className="text-sm font-semibold" style={{ color: ink }}>
                {duration.suffix}
              </Text>
            ) : null}
          </View>
        </Pressable>
        {onEdit ? (
          <PlatedKey
            face={EDIT_KEY_FACE}
            tone="paper"
            radius={theme.borderRadius.inner}
            accessibilityLabel={t('common.edit')}
            hitSlop={6}
            onPress={onEdit}
          >
            {(keyInk) => <Pencil size={theme.iconSize.sm} color={keyInk} strokeWidth={2.5} />}
          </PlatedKey>
        ) : null}
      </SkinSurface>
      <View className="flex-row gap-3">
        <PlatedStatTile
          tone="yellow"
          label={t('workoutDetail.volume')}
          value={volume}
          detail={volumeUnit}
        />
        {energy === undefined ? null : (
          <PlatedStatTile
            tone="orange"
            label={t('workoutDetail.calories')}
            value={energy}
            detail={energyUnit}
          />
        )}
        {records === undefined ? null : (
          <PlatedStatTile
            tone="lilac"
            label={t('workoutSummary.personalRecords')}
            value={records}
          />
        )}
      </View>
    </View>
  );
}
