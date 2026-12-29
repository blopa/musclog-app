import { History, Pencil, RefreshCw, Trash2 } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { MenuButton } from 'platework/src/components/MenuButton';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated, tiltFor } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUpMenu, BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { EatingPhaseBadge } from '@/components/EatingPhaseBadge';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { type EatingPhaseUI } from '@/types/EatingPhaseUI';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { getWeightUnitI18nKey } from '@/utils/units';

interface GoalHistoryItem {
  id: string;
  dateRange: string;
  phase: EatingPhaseUI;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  weight: number | null;
  bodyFat?: number | null;
  isDynamic?: boolean;
}

interface GoalHistoryCardProps {
  goal: GoalHistoryItem;
  index?: number;
  isLast?: boolean;
  onEdit?: () => void;
  onRegenerateCheckins?: () => void;
  onDelete?: () => void;
  isRegenerating?: boolean;
}

export function GoalHistoryCard({
  goal,
  index,
  isLast = false,
  onEdit,
  onRegenerateCheckins,
  onDelete,
  isRegenerating = false,
}: GoalHistoryCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  const { t } = useTranslation();
  const { formatInteger, formatRoundedDecimal, locale } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const { units } = useSettings();
  const weightUnitKey = getWeightUnitI18nKey(units);
  const weightDisplay =
    goal.weight != null ? formatDisplayWeightKg(locale, units, goal.weight) : null;
  const [menuVisible, setMenuVisible] = useKeyedState<boolean>(
    (previous) => {
      if (previous === undefined) {
        return false;
      }

      if (previous.deps[0] && !isRegenerating) {
        return false;
      }

      return previous.value;
    },
    [isRegenerating]
  );

  const hasMenu = onEdit != null || onDelete != null;

  const menuItems: BottomPopUpMenuItem[] = [
    ...(onEdit
      ? [
          {
            icon: Pencil,
            iconColor: theme.colors.text.primary,
            title: t('goalsManagement.manageGoalData.editGoal'),
            description: t('goalsManagement.manageGoalData.editGoalDesc'),
            onPress: onEdit,
          },
        ]
      : []),
    ...(onRegenerateCheckins
      ? [
          {
            icon: RefreshCw,
            iconColor: theme.colors.text.primary,
            title: t('goalsManagement.manageGoalData.regenerateCheckins'),
            description: t('goalsManagement.manageGoalData.regenerateCheckinsDesc'),
            onPress: onRegenerateCheckins,
            keepOpenOnPress: true,
          },
        ]
      : []),
    ...(onDelete
      ? [
          {
            icon: Trash2,
            iconColor: theme.colors.status.error,
            title: t('goalsManagement.manageGoalData.deleteGoal'),
            description: t('goalsManagement.manageGoalData.deleteGoalDesc'),
            titleColor: theme.colors.status.error,
            onPress: onDelete,
          },
        ]
      : []),
  ];

  const historySticker = (
    <Sticker
      tone="lilac"
      size={40}
      tilt={tiltFor(index ?? 0)}
      flatClassName="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-bg-card"
      flatStyle={{ borderColor: theme.colors.border.brand }}
      flatInk={theme.colors.text.secondary}
    >
      {(ink) => <History size={theme.iconSize.lg} color={ink} />}
    </Sticker>
  );

  return (
    <View className="relative mb-6 flex-row gap-4">
      {!isLast ? (
        <View
          className="absolute left-[19px] top-10"
          style={{
            bottom: -24,
            width: isPlated(theme.skin) ? theme.skin.outline.regular : 0.5,
            backgroundColor: isPlated(theme.skin)
              ? theme.skin.tones.dark.plate
              : theme.colors.border.brand,
          }}
        />
      ) : null}

      {plated ? <View className="relative z-10 shrink-0">{historySticker}</View> : historySticker}

      <View className="flex-1 pb-2">
        <View className="mb-1 flex-row items-center justify-between">
          <Text className="text-xs font-semibold text-text-secondary">{goal.dateRange}</Text>
          <View className="flex-row items-center gap-1">
            <EatingPhaseBadge phase={goal.phase} variant="compact" showBorder={true} />
            {hasMenu ? (
              <MenuButton
                accessibilityLabel={t('common.a11y.moreOptions')}
                size="sm"
                onPress={() => setMenuVisible(true)}
              />
            ) : null}
          </View>
        </View>

        {hasMenu ? (
          <BottomPopUpMenu
            visible={menuVisible}
            onClose={() => setMenuVisible(false)}
            title={t('goalsManagement.manageGoalData.goalOptions')}
            items={menuItems}
            isLoading={isRegenerating}
            loadingTitle={t('common.processing')}
          />
        ) : null}

        <GenericCard variant="flat">
          <View className="p-3">
            <View className="flex-row items-center justify-between">
              <View className="flex-col">
                {goal.isDynamic ? (
                  <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
                    {t('goalHistoryCard.dynamic')}
                  </Text>
                ) : (
                  <>
                    <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
                      {formatEnergy(goal.calories)}{' '}
                      <Text
                        className="font-normal text-text-secondary"
                        style={{ fontSize: theme.typography.fontSize.xs }}
                      >
                        {unitLabel}
                      </Text>
                    </Text>
                    <Text
                      className="text-text-secondary"
                      style={{ fontSize: theme.typography.fontSize.xs }}
                    >
                      {[
                        `${t('goalHistoryCard.proteinPrefix')}:${formatInteger(goal.protein)}${t('goalHistoryCard.g')}`,
                        `${t('goalHistoryCard.carbsPrefix')}:${formatInteger(goal.carbs)}${t('goalHistoryCard.g')}`,
                        `${t('goalHistoryCard.fatPrefix')}:${formatInteger(goal.fat)}${t('goalHistoryCard.g')}`,
                      ].reduce((first, second) => t('common.joinBullet', { first, second }))}
                    </Text>
                  </>
                )}
              </View>
              <View className="items-end">
                {weightDisplay != null ? (
                  <Text className="text-xs font-semibold text-text-secondary" style={displayFont}>
                    {weightDisplay} {t(weightUnitKey)}
                  </Text>
                ) : null}
                {goal.bodyFat != null ? (
                  <Text
                    className="text-text-secondary"
                    style={{ fontSize: theme.typography.fontSize.xs }}
                  >
                    {formatRoundedDecimal(goal.bodyFat, 1)}% {t('goalHistoryCard.bf')}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        </GenericCard>
      </View>
    </View>
  );
}
