import { Copy, FileJson, QrCode, Send } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import {
  type WorkoutExport,
  WorkoutExportService,
  type WorkoutExportTarget,
} from '@/database/services/WorkoutExportService';
import { workoutTargetHasImage } from '@/database/share/buildWorkoutShare';
import { useCopyText } from '@/hooks/useCopyText';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { useTheme } from '@/hooks/useTheme';
import { WORKOUT_PLAN_FILE_NAME } from '@/utils/aiWorkoutPlan/instructions';
import type { ExportLoss } from '@/utils/aiWorkoutPlan/templateShare';
import { shareTextFile } from '@/utils/file';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';

import { ShareOpticalSendModal } from './ShareOpticalSendModal';

const LOSS_KEYS: Record<ExportLoss, string> = {
  weights: 'workouts.shareSheet.losses.weights',
  warmups: 'workouts.shareSheet.losses.warmups',
  setDetails: 'workouts.shareSheet.losses.setDetails',
  progression: 'workouts.shareSheet.losses.progression',
  weekDays: 'workouts.shareSheet.losses.weekDays',
  workoutDescriptions: 'workouts.shareSheet.losses.workoutDescriptions',
  extraWorkouts: 'workouts.shareSheet.losses.extraWorkouts',
};

export type WorkoutShareTarget = WorkoutExportTarget & { name: string };

type WorkoutShareSheetProps = {
  target: WorkoutShareTarget;
  onClose: () => void;
};

export function WorkoutShareSheet({ target, onClose }: WorkoutShareSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const copyText = useCopyText();
  const { shareText } = useNativeShareText();
  const { value: built } = useKeyedAsync<WorkoutShareTarget, WorkoutExport | null>(
    target,
    (forTarget) => WorkoutExportService.build(forTarget),
    null,
    {
      scope: 'WorkoutShareSheet.build',
      onError: () => {
        showSnackbar('error', t('common.error'));

        return null;
      },
    }
  );
  const exportTarget = useMemo<WorkoutExportTarget>(
    () => ({ id: target.id, kind: target.kind }),
    [target.id, target.kind]
  );
  const { value: hasImage } = useKeyedAsync<WorkoutExportTarget, boolean>(
    exportTarget,
    workoutTargetHasImage,
    false,
    { scope: 'WorkoutShareSheet.hasImage' }
  );
  const [sendVisible, setSendVisible] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      onClose();
    } catch (error) {
      handleError(error, 'WorkoutShareSheet.share', { snackbarMessage: t('common.error') });
    }
  };

  const items: BottomPopUpMenuItem[] = [
    {
      icon: QrCode,
      iconColor: theme.colors.text.primary,
      title: t('opticalTransfer.workoutShare.option'),
      description: t('opticalTransfer.workoutShare.optionDescription'),
      keepOpenOnPress: true,
      onPress: () => setSendVisible(true),
    },
  ];
  const notes: string[] = [];

  if (built) {
    const { file, hasLink, message } = built;

    items.push({
      icon: Send,
      iconColor: theme.colors.text.primary,
      title: t('workouts.shareSheet.message'),
      description: hasLink
        ? t('workouts.shareSheet.messageWithLink')
        : t('workouts.shareSheet.messageWithoutLink'),
      keepOpenOnPress: true,
      onPress: () => void run(() => shareText(message)),
    });

    if (file) {
      items.push(
        {
          icon: Copy,
          iconColor: theme.colors.text.primary,
          title: t('workouts.shareSheet.copyJson'),
          description: t('workouts.shareSheet.copyJsonDescription'),
          keepOpenOnPress: true,
          onPress: () => void run(() => copyText(file.json, t('workouts.shareSheet.jsonCopied'))),
        },
        {
          icon: FileJson,
          iconColor: theme.colors.text.primary,
          title: t('workouts.shareSheet.jsonFile'),
          description: t('workouts.shareSheet.jsonFileDescription'),
          keepOpenOnPress: true,
          onPress: () =>
            void run(() => shareTextFile(WORKOUT_PLAN_FILE_NAME, file.json, 'application/json')),
        }
      );

      if (file.losses.length > 0) {
        notes.push(
          t('workouts.shareSheet.notIncluded', {
            items: file.losses.map((loss) => t(LOSS_KEYS[loss])).join(', '),
          })
        );
      }

      if (file.skippedExercises > 0) {
        notes.push(t('workouts.shareSheet.skipped', { count: file.skippedExercises }));
      }

      if (file.ownExercises > 0) {
        notes.push(t('workouts.shareSheet.ownExercises'));
      }
    } else {
      notes.push(t('workouts.shareSheet.nothingToExport'));
    }
  }

  return (
    <BottomPopUpMenu
      visible
      onClose={onClose}
      title={t('workouts.shareSheet.title')}
      subtitle={target.name}
      items={items}
      footer={
        notes.length > 0 ? (
          <View className="gap-1">
            {notes.map((note) => (
              <Text key={note} className="text-sm text-text-tertiary">
                {note}
              </Text>
            ))}
          </View>
        ) : undefined
      }
      nestedModals={
        sendVisible ? (
          <ShareOpticalSendModal
            visible
            onClose={() => setSendVisible(false)}
            target={{ hasImage, kind: 'workout', target: exportTarget }}
          />
        ) : undefined
      }
    />
  );
}
