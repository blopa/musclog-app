import { ExternalLink, PersonStanding, ScrollText, Trophy } from 'lucide-react-native';
import { SkinBox, SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';

type ChatWorkoutCompletedCardProps = {
  workoutName: string;
  volume: string;
  duration: string;
  personalRecords: number;
  onViewDetails?: () => void;
  onViewMuscles?: () => void;
};

export function ChatWorkoutCompletedCard({
  workoutName,
  volume,
  duration,
  personalRecords,
  onViewDetails,
  onViewMuscles,
}: ChatWorkoutCompletedCardProps) {
  const theme = useTheme();
  const infoInk = useSkinInk('info');
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  return (
    <SkinBox
      className="overflow-hidden rounded-card rounded-bl-tag"
      style={{
        backgroundColor: theme.colors.background.card,
        borderWidth: theme.borderWidth.thin,
        borderColor: theme.colors.border.light,
        minWidth: theme.size['240'],
      }}
    >
      <View
        className="p-4"
        style={{
          borderBottomWidth: theme.borderWidth.thin,
          borderBottomColor: theme.colors.border.light,
          backgroundColor: theme.colors.background.cardElevated,
        }}
      >
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-lg font-semibold leading-tight text-text-primary">
              {workoutName}
            </Text>
            <View className="mt-1 flex-row items-center gap-1.5">
              <Trophy size={14} color={theme.colors.accent.primary} />
              <Text
                className="text-sm font-semibold"
                style={{ color: theme.colors.accent.primary }}
              >
                {t('workoutSummary.workoutCompleted')}
              </Text>
            </View>
          </View>
          <View
            className="rounded-control p-2"
            style={{ backgroundColor: theme.colors.tint.indigo10 }}
          >
            <ScrollText size={20} color={theme.colors.status.indigo} />
          </View>
        </View>
      </View>

      <View className="flex-row p-4">
        <View className="flex-1">
          <Text className="text-xs font-semibold" style={{ color: theme.colors.text.tertiary }}>
            {t('workoutSummary.volume')}
          </Text>
          <Text className="mt-0.5 text-sm font-semibold text-text-primary">{volume}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-xs font-semibold" style={{ color: theme.colors.text.tertiary }}>
            {t('workoutSummary.duration')}
          </Text>
          <Text className="mt-0.5 text-sm font-semibold text-text-primary">{duration}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-xs font-semibold" style={{ color: theme.colors.text.tertiary }}>
            {t('workoutSummary.newPRs')}
          </Text>
          <Text
            className="mt-0.5 text-sm font-semibold"
            style={{
              color: personalRecords > 0 ? theme.colors.accent.primary : theme.colors.text.primary,
            }}
          >
            {formatInteger(personalRecords, { useGrouping: false })}
          </Text>
        </View>
      </View>

      {onViewDetails || onViewMuscles ? (
        <View className="gap-2 px-4 pb-4">
          {onViewDetails ? (
            <SkinPressable
              accessibilityRole="button"
              onPress={onViewDetails}
              className="w-full flex-row items-center justify-center gap-2 rounded-control py-2.5 active:scale-95"
              style={{
                backgroundColor: theme.colors.background.primary,
                borderWidth: theme.borderWidth.thin,
                borderColor: theme.colors.border.light,
              }}
            >
              <Text className="text-sm font-semibold text-text-primary">
                {t('workoutSummary.viewDetails')}
              </Text>
              <ExternalLink size={14} color={theme.colors.text.primary} />
            </SkinPressable>
          ) : null}
          {onViewMuscles ? (
            <SkinPressable
              tone="info"
              accessibilityRole="button"
              onPress={onViewMuscles}
              className="w-full flex-row items-center justify-center gap-2 rounded-control py-2.5 active:scale-95"
              style={{
                backgroundColor: theme.colors.tint.primary10,
                borderWidth: theme.borderWidth.thin,
                borderColor: theme.colors.accent.primary + '33',
              }}
            >
              <Text
                className="text-sm font-semibold"
                style={{ color: infoInk ?? theme.colors.accent.primary }}
              >
                {t('workoutSummary.viewMuscles')}
              </Text>
              <PersonStanding size={14} color={infoInk ?? theme.colors.accent.primary} />
            </SkinPressable>
          ) : null}
        </View>
      ) : null}
    </SkinBox>
  );
}
