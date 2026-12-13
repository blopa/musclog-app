import { Dumbbell, Eye, Pencil, RefreshCw, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUpMenu, BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import { MenuButton } from '@/components/theme/MenuButton';
import type ExerciseGoal from '@/database/models/ExerciseGoal';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useExerciseGoalProgress } from '@/hooks/useExerciseGoalProgress';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { inBackground } from '@/utils/inBackground';
import { isPlated } from '@/utils/skin';
import { getWeightUnitI18nKey } from '@/utils/units';

import { GenericCard } from './GenericCard';

interface CurrentExerciseGoalCardProps {
  goal: ExerciseGoal;
  onEdit?: () => void;
  onDelete?: () => void;
  onViewDetails?: () => void;
}

export function CurrentExerciseGoalCard({
  goal,
  onEdit,
  onDelete,
  onViewDetails,
}: CurrentExerciseGoalCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const successInk = useSkinInk('success');
  const infoInk = useSkinInk('info');
  const warningInk = useSkinInk('warning');
  const errorInk = useSkinInk('error');
  const { t } = useTranslation();
  const { units } = useSettings();
  const { locale, formatRoundedDecimal } = useFormatAppNumber();
  const {
    projection,
    sessionsThisWeek,
    recalculateBaseline,
    isLoading,
    currentBaseline1rm,
    recentAverage1RM,
    dataPoints,
  } = useExerciseGoalProgress(goal);
  const [menuVisible, setMenuVisible] = useState(false);
  const [confirmRecalculateVisible, setConfirmRecalculateVisible] = useState(false);

  const weightUnitKey = getWeightUnitI18nKey(units);

  const handleRecalculate = () => {
    if (isLoading) {
      return;
    }

    setMenuVisible(false);
    if (recentAverage1RM != null) {
      setConfirmRecalculateVisible(true);
    } else {
      inBackground(recalculateBaseline(), 'CurrentExerciseGoalCard.recalculateBaseline');
    }
  };

  const handleConfirmRecalculate = async () => {
    setConfirmRecalculateVisible(false);
    await recalculateBaseline();
  };

  const renderProjectionStatus = () => {
    if (!projection) {
      return null;
    }

    if (projection.status === 'achieved') {
      return (
        <SkinBox tone="success" nested className="rounded-control bg-status-success/10 p-3">
          <Text
            className="text-center font-bold"
            style={{ color: successInk ?? theme.colors.status.success }}
          >
            {projection.achievedDate
              ? t('exerciseGoals.card.achieved', {
                  date: new Date(projection.achievedDate).toLocaleDateString(locale, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  }),
                })
              : t('exerciseGoals.card.achieved')}
          </Text>
        </SkinBox>
      );
    }

    if (projection.status === 'ready_to_achieve') {
      return (
        <SkinBox tone="info" nested className="rounded-control bg-accent-primary/10 p-3">
          <Text
            className="text-center text-sm font-medium"
            style={{ color: infoInk ?? theme.colors.accent.primary }}
          >
            {t('exerciseGoals.card.readyToAchieve')}
          </Text>
        </SkinBox>
      );
    }

    if (projection.status === 'stalling') {
      return (
        <SkinBox tone="warning" nested className="rounded-control bg-status-warning/10 p-3">
          <Text
            className="text-center text-sm font-medium"
            style={{ color: warningInk ?? theme.colors.status.warning }}
          >
            {t('exerciseGoals.card.stalling')}
          </Text>
        </SkinBox>
      );
    }

    if (projection.status === 'declining') {
      return (
        <SkinBox tone="error" nested className="rounded-control bg-status-error/10 p-3">
          <Text
            className="text-center text-sm font-medium"
            style={{ color: errorInk ?? theme.colors.status.error }}
          >
            {t('exerciseGoals.card.declining')}
          </Text>
        </SkinBox>
      );
    }

    if (projection.status === 'insufficient_data') {
      return (
        <Text className="text-center text-sm italic text-text-tertiary">
          {t('exerciseGoals.card.insufficientData')}
        </Text>
      );
    }

    if (projection.status === 'no_history') {
      return (
        <Text className="text-center text-sm italic text-text-tertiary">
          {t('exerciseGoals.card.noHistory')}
        </Text>
      );
    }

    if (projection.projectedWeeks && projection.projectedDate) {
      return (
        <Text className="text-sm text-text-secondary">
          {t('exerciseGoals.card.projectedDate', {
            weeks: Math.ceil(projection.projectedWeeks),
            date: projection.projectedDate.toLocaleDateString(locale, {
              month: 'short',
              year: 'numeric',
            }),
          })}
        </Text>
      );
    }

    return null;
  };

  const menuItems: BottomPopUpMenuItem[] = [
    ...(goal.goalType === '1rm'
      ? [
          {
            icon: RefreshCw,
            iconColor: theme.colors.text.primary,
            title: t('exerciseGoals.detail.recalculateBaseline'),
            description: '',
            onPress: handleRecalculate,
          },
        ]
      : []),
    ...(onViewDetails
      ? [
          {
            icon: Eye,
            iconColor: theme.colors.text.primary,
            title: t('exerciseGoals.detail.viewDetails'),
            description: '',
            onPress: onViewDetails,
          },
        ]
      : []),
    ...(onEdit
      ? [
          {
            icon: Pencil,
            iconColor: theme.colors.text.primary,
            title: t('common.edit'),
            description: '',
            onPress: onEdit,
          },
        ]
      : []),
    ...(onDelete
      ? [
          {
            icon: Trash2,
            iconColor: theme.colors.status.error,
            title: t('exerciseGoals.deleteGoal'),
            description: t('exerciseGoals.deleteGoalMessage'),
            titleColor: theme.colors.status.error,
            onPress: onDelete,
          },
        ]
      : []),
  ];

  const render1RMGoal = () => {
    const targetWeightDisplay = formatDisplayWeightKg(locale, units, goal.targetWeight ?? 0);

    return (
      <View className="p-4">
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            <Sticker
              tone="primary"
              size={40}
              tilt={-3}
              flatClassName="rounded-control p-2"
              flatStyle={{ backgroundColor: theme.colors.accent.primary10 }}
              flatInk={theme.colors.accent.primary}
            >
              {(ink) => <Dumbbell size={theme.iconSize.md} color={ink} />}
            </Sticker>
            <View>
              <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
                {goal.exerciseNameSnapshot}
              </Text>
              <Text className="text-xs text-text-secondary">
                {t('exerciseGoals.goalTypes.1rm')}
              </Text>
            </View>
          </View>
          <MenuButton
            accessibilityLabel={t('common.a11y.moreOptions')}
            onPress={() => setMenuVisible(true)}
          />
        </View>

        {!projection ? (
          <>
            <View className="mb-4">
              <Text className="text-sm text-text-secondary">
                {t('exerciseGoals.card.target')}: {targetWeightDisplay} {t(weightUnitKey)}
              </Text>
            </View>
            <Text className="text-center text-sm italic text-text-tertiary">
              {t('exerciseGoals.card.noHistory')}
            </Text>
          </>
        ) : (
          <>
            <View className="mb-4">
              <View className="mb-1 flex-row justify-between">
                <Text className="text-sm text-text-secondary">
                  {t('exerciseGoals.card.target')}: {targetWeightDisplay} {t(weightUnitKey)}
                </Text>
                <Text className="text-sm font-semibold text-text-primary" style={displayFont}>
                  {formatRoundedDecimal(projection.progressPercent, 2)}%
                </Text>
              </View>
              {isPlated(theme.skin) ? (
                <View
                  className="h-4 w-full overflow-hidden rounded-tag"
                  style={{
                    backgroundColor: theme.colors.background.tint,
                    borderWidth: theme.skin.outline.regular,
                    borderColor: theme.skin.tones.dark.outline,
                  }}
                >
                  <View
                    className="h-full"
                    style={{
                      width: `${Math.min(100, Math.max(0, projection.progressPercent))}%`,
                      backgroundColor: theme.skin.tones.primary.fill,
                      borderRightWidth:
                        projection.progressPercent > 0 && projection.progressPercent < 100
                          ? theme.skin.outline.regular
                          : 0,
                      borderRightColor: theme.skin.tones.dark.outline,
                    }}
                  />
                </View>
              ) : (
                <View className="h-2 w-full overflow-hidden rounded-full bg-bg-tint">
                  <View
                    className="h-full bg-accent-primary"
                    style={{ width: `${projection.progressPercent}%` }}
                  />
                </View>
              )}
            </View>

            <View className="mb-4 flex-row justify-between">
              <View>
                <Text className="text-xs text-text-secondary">
                  {t('exerciseGoals.card.currentEstimate')}
                </Text>
                <Text className="text-base font-semibold text-text-primary" style={displayFont}>
                  {formatDisplayWeightKg(locale, units, projection.currentEstimated1RM)}{' '}
                  {t(weightUnitKey)}
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-xs text-text-secondary">
                  {t('exerciseGoals.card.deltaSinceStart', {
                    value: formatDisplayWeightKg(
                      locale,
                      units,
                      Math.abs(projection.deltaFromBaseline)
                    ),
                    unit: t(weightUnitKey),
                  })}
                </Text>
              </View>
            </View>

            {renderProjectionStatus()}
          </>
        )}
      </View>
    );
  };

  const renderConsistencyGoal = () => {
    return (
      <View className="p-4">
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            <Sticker
              tone="cyan"
              size={40}
              tilt={3}
              flatClassName="rounded-control p-2"
              flatStyle={{ backgroundColor: theme.colors.accent.primary10 }}
              flatInk={theme.colors.accent.primary}
            >
              {(ink) => <Dumbbell size={theme.iconSize.md} color={ink} />}
            </Sticker>
            <View>
              <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
                {t('exerciseGoals.goalTypes.consistency')}
              </Text>
              <Text className="text-xs text-text-secondary">
                {t('exerciseGoals.card.sessionsThisWeek', {
                  count: sessionsThisWeek,
                  target: goal.targetSessionsPerWeek,
                })}
              </Text>
            </View>
          </View>
          <MenuButton
            accessibilityLabel={t('common.a11y.moreOptions')}
            onPress={() => setMenuVisible(true)}
          />
        </View>

        <Text className="text-sm text-text-secondary">
          Target: {goal.targetSessionsPerWeek} sessions per week
        </Text>
      </View>
    );
  };

  return (
    <View className="mb-4">
      <GenericCard variant="flat">
        {goal.goalType === '1rm' ? render1RMGoal() : renderConsistencyGoal()}

        <BottomPopUpMenu
          visible={menuVisible}
          onClose={() => setMenuVisible(false)}
          title={t('exerciseGoals.title')}
          items={menuItems}
        />
      </GenericCard>

      <ConfirmationModal
        visible={confirmRecalculateVisible}
        onClose={() => setConfirmRecalculateVisible(false)}
        onConfirm={handleConfirmRecalculate}
        title={t('exerciseGoals.detail.recalculateBaselineTitle')}
        message={t('exerciseGoals.detail.recalculateBaselineConfirmation', {
          oldValue: formatDisplayWeightKg(
            locale,
            units,
            currentBaseline1rm ?? (dataPoints.length > 0 ? dataPoints[0].estimated1RM : 0)
          ),
          oldUnit: t(weightUnitKey),
          newValue: formatDisplayWeightKg(locale, units, recentAverage1RM ?? 0),
          newUnit: t(weightUnitKey),
        })}
        confirmLabel={t('common.confirm')}
      />
    </View>
  );
}
