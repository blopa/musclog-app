import { Clock, Dumbbell, Layers, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker } from '@/components/skin/Sticker';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, tiltFor, type ToneName } from '@/utils/skin';

type PlanPreviewCardProps = {
  title: string;
  description?: string;
  dayCount: number;
  exerciseCount: number;
  minutes: number | null;
  days: [day: number, exerciseCount: number][];
};

type Stat = { Icon: LucideIcon; label: string; tone: ToneName };

const DAY_TONES: ToneName[] = ['yellow', 'cyan', 'pink', 'orange', 'lilac'];
const DAY_STICKER_SIZE = 36;

function usePlanStats({ dayCount, exerciseCount, minutes }: PlanPreviewCardProps): Stat[] {
  const { t } = useTranslation();
  const stats: Stat[] = [
    { Icon: Layers, label: t('onboarding.firstWorkout.days', { count: dayCount }), tone: 'yellow' },
    {
      Icon: Dumbbell,
      label: t('onboarding.firstWorkout.exercises', { count: exerciseCount }),
      tone: 'cyan',
    },
  ];

  if (minutes) {
    stats.push({
      Icon: Clock,
      label: t('onboarding.firstWorkout.minutes', { count: minutes }),
      tone: 'pink',
    });
  }

  return stats;
}

function PlatedPlanPreviewCard(props: PlanPreviewCardProps) {
  const { title, description, days } = props;
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { tones } = usePlatedSkin();
  const stats = usePlanStats(props);
  const { ink, inkSoft } = tones.primary;

  return (
    <View className="gap-3">
      <SkinSurface
        tone="primary"
        plate="lg"
        plateTone="pink"
        outline="strong"
        outlineColor={tones.dark.outline}
        tier="slab"
        seed="plan-preview"
        radius={theme.borderRadius.card}
        faceClassName="gap-3 px-5 py-6"
        decor={[
          { shape: 'sparks', tone: 'pink', anchor: 'topRight', x: 12, y: 8, size: 22 },
          { shape: 'squiggle', tone: 'cyan', anchor: 'bottomRight', x: 16, y: 10, size: 34 },
        ]}
      >
        <Text className="pr-6 text-2xl font-bold" style={{ ...displayFont, color: ink }}>
          {title}
        </Text>
        {description ? (
          <Text className="text-sm" style={{ color: inkSoft }}>
            {description}
          </Text>
        ) : null}
        <View className="flex-row flex-wrap gap-2 pb-2">
          {stats.map(({ Icon, label, tone }, index) => (
            <SkinSurface
              key={tone}
              tone={tone}
              plate="sm"
              outlineColor={tones.dark.outline}
              radius={theme.borderRadius.tag}
              style={{ transform: [{ rotate: `${tiltFor(index)}deg` }] }}
              faceClassName="flex-row items-center gap-1.5 px-2.5 py-1.5"
            >
              <Icon size={theme.iconSize.xs} color={tones[tone].ink} strokeWidth={2.5} />
              <Text className="text-xs font-semibold" style={{ color: tones[tone].ink }}>
                {label}
              </Text>
            </SkinSurface>
          ))}
        </View>
      </SkinSurface>

      {days.map(([day, count], index) => {
        const tone = DAY_TONES[index % DAY_TONES.length];

        return (
          <SkinSurface
            key={day}
            tone="dark"
            plate="sm"
            plateTone={tone}
            radius={theme.borderRadius.control}
            faceClassName="flex-row items-center gap-3 px-3 py-3"
          >
            <Sticker size={DAY_STICKER_SIZE} tone={tone} tilt={tiltFor(index)}>
              {(stickerInk) => (
                <Dumbbell size={theme.iconSize.sm} color={stickerInk} strokeWidth={2.5} />
              )}
            </Sticker>
            <View className="min-w-0 flex-1 flex-row flex-wrap items-baseline justify-between gap-x-3">
              <Text
                className="text-lg font-bold"
                style={{ ...displayFont, color: tones.dark.ink, paddingRight: 4 }}
              >
                {t('onboarding.firstWorkout.dayLabel', { day: formatInteger(day) })}
              </Text>
              <Text className="text-sm" style={{ color: tones.dark.inkSoft }}>
                {t('onboarding.firstWorkout.dayExercises', { count })}
              </Text>
            </View>
          </SkinSurface>
        );
      })}

      <Text className="text-xs" style={{ color: theme.colors.text.tertiary }}>
        {t('onboarding.firstWorkout.editHint')}
      </Text>
    </View>
  );
}

function FlatPlanPreviewCard(props: PlanPreviewCardProps) {
  const { title, description, days } = props;
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const stats = usePlanStats(props);

  return (
    <SkinBox
      className="gap-4 p-5"
      style={{
        backgroundColor: theme.colors.background.cardElevated,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1.5,
        borderColor: theme.colors.accent.primary,
      }}
    >
      <Text
        className="font-bold"
        style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.xl }}
      >
        {title}
      </Text>
      {description ? (
        <Text
          style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
        >
          {description}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {stats.map(({ Icon, label, tone }) => (
          <View
            key={tone}
            className="flex-row items-center gap-1.5 rounded-tag px-3 py-1.5"
            style={{ backgroundColor: theme.colors.background.cardElevated }}
          >
            <Icon size={14} color={theme.colors.text.secondary} />
            <Text
              style={{
                color: theme.colors.text.secondary,
                fontSize: theme.typography.fontSize.xs,
              }}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>
      <View className="gap-2">
        {days.map(([day, count]) => (
          <SkinBox
            nested
            key={day}
            className="flex-row items-center justify-between px-4 py-3"
            style={{
              backgroundColor: theme.colors.background.card,
              borderRadius: theme.borderRadius.lg,
            }}
          >
            <Text
              className="font-semibold"
              style={{
                color: theme.colors.text.primary,
                fontSize: theme.typography.fontSize.base,
              }}
            >
              {t('onboarding.firstWorkout.dayLabel', { day: formatInteger(day) })}
            </Text>
            <Text
              style={{
                color: theme.colors.text.secondary,
                fontSize: theme.typography.fontSize.sm,
              }}
            >
              {t('onboarding.firstWorkout.dayExercises', { count })}
            </Text>
          </SkinBox>
        ))}
      </View>
      <Text style={{ color: theme.colors.text.tertiary, fontSize: theme.typography.fontSize.xs }}>
        {t('onboarding.firstWorkout.editHint')}
      </Text>
    </SkinBox>
  );
}

export function PlanPreviewCard(props: PlanPreviewCardProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? <PlatedPlanPreviewCard {...props} /> : <FlatPlanPreviewCard {...props} />;
}
