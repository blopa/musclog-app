import { CalendarPlus, Coffee, Pencil, QrCode, Scale, Sparkles, Target } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';

type DailySummaryBottomMenuProps = {
  visible: boolean;
  onClose: () => void;
  onGoalsManagementPress: () => void;
  onEditCurrentGoalPress?: () => void;
  showEditCurrentGoal?: boolean;
  onCopyDayFromHistoryPress?: () => void;
  onMarkFastingDayPress?: () => void;
  onSendDayToPhonePress?: () => void;
  onGetDayInsightsPress?: () => void;
  weeklyReview?: { onPress: () => void; targetsSummary: string };
};

export function DailySummaryBottomMenu({
  visible,
  onClose,
  onGoalsManagementPress,
  onEditCurrentGoalPress,
  showEditCurrentGoal = false,
  onCopyDayFromHistoryPress,
  onMarkFastingDayPress,
  onSendDayToPhonePress,
  onGetDayInsightsPress,
  weeklyReview,
}: DailySummaryBottomMenuProps) {
  const { t } = useTranslation();

  const dailySummaryMenuItems: BottomPopUpMenuItem[] = [
    ...(onGetDayInsightsPress
      ? [
          {
            icon: Sparkles,
            showChevron: true,
            title: t('food.actions.getDayInsights'),
            description: t('food.actions.getDayInsightsDesc'),
            onPress: onGetDayInsightsPress,
          },
        ]
      : []),
    ...(showEditCurrentGoal && onEditCurrentGoalPress
      ? [
          {
            icon: Pencil,
            showChevron: true,
            title: t('goalsManagement.manageGoalData.editGoal'),
            description: t('goalsManagement.manageGoalData.editGoalDesc'),
            onPress: onEditCurrentGoalPress,
          },
        ]
      : []),
    ...(onCopyDayFromHistoryPress
      ? [
          {
            icon: CalendarPlus,
            showChevron: true,
            title: t('food.actions.copyDayFromHistory'),
            description: t('food.actions.copyDayFromHistoryDesc'),
            onPress: onCopyDayFromHistoryPress,
          },
        ]
      : []),
    ...(onMarkFastingDayPress
      ? [
          {
            icon: Coffee,
            showChevron: true,
            title: t('food.fastingDay.markButton'),
            description: t('food.fastingDay.markDescription'),
            onPress: onMarkFastingDayPress,
          },
        ]
      : []),
    ...(onSendDayToPhonePress
      ? [
          {
            icon: QrCode,
            showChevron: true,
            title: t('food.actions.sendDayToPhone'),
            description: t('food.actions.sendDayToPhoneDesc'),
            onPress: onSendDayToPhonePress,
          },
        ]
      : []),
    ...(weeklyReview
      ? [
          {
            icon: Target,
            title: t('weeklyReview.title'),
            description: weeklyReview.targetsSummary,
            showChevron: true,
            testID: 'weekly-review-entry',
            onPress: weeklyReview.onPress,
          },
        ]
      : []),
    {
      icon: Scale,
      showChevron: true,
      title: t('settings.advancedSettings.manageGoalsData'),
      description: t('settings.advancedSettings.manageGoalsDataSubtitle'),
      onPress: onGoalsManagementPress,
    },
  ];

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t('dailySummaryCard.dailySummary')}
      items={dailySummaryMenuItems}
    />
  );
}
