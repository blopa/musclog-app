import { List, Pencil, Share2, Sparkles, Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { useTheme } from '@/hooks/useTheme';

type PastWorkoutBottomMenuProps = {
  visible: boolean;
  onClose: () => void;
  workoutName: string;
  onEdit?: () => void;
  onShare?: () => void;
  onDelete?: () => void;
  onPreview?: () => void;
  onGetFeedback?: () => void;
};

export function PastWorkoutBottomMenu({
  visible,
  onClose,
  workoutName,
  onEdit,
  onShare,
  onDelete,
  onPreview,
  onGetFeedback,
}: PastWorkoutBottomMenuProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const menuItems: BottomPopUpMenuItem[] = [
    ...(onGetFeedback
      ? [
          {
            icon: Sparkles,
            iconColor: theme.colors.accent.primary,
            title: t('workoutDetails.getFeedback'),
            description: t('workoutDetails.getFeedbackDescription'),
            onPress: onGetFeedback,
          },
        ]
      : []),
    {
      icon: List,
      iconColor: theme.colors.text.primary,
      title: t('workoutDetails.preview'),
      description: t('workoutDetails.previewDescription'),
      onPress: () => {
        onClose();
        onPreview?.();
      },
    },
    {
      icon: Pencil,
      iconColor: theme.colors.text.primary,
      title: t('workoutDetails.edit'),
      description: t('workoutDetails.editDescription'),
      onPress: () => {
        onClose();
        onEdit?.();
      },
    },
    {
      icon: Share2,
      iconColor: theme.colors.text.primary,
      title: t('workoutDetails.share'),
      description: t('workoutDetails.shareDescription'),
      onPress: () => {
        onClose();
        onShare?.();
      },
    },
    ...(onDelete
      ? [
          {
            icon: Trash2,
            iconColor: theme.colors.status.error,
            title: t('workoutDetails.delete'),
            description: t('workoutDetails.deleteDescription'),
            titleColor: theme.colors.status.error,
            onPress: () => {
              onClose();
              onDelete?.();
            },
          },
        ]
      : []),
  ];

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={workoutName}
      subtitle={t('workoutDetails.subtitle')}
      items={menuItems}
    />
  );
}
