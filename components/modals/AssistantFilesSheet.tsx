import * as Clipboard from 'expo-clipboard';
import { Copy, FileJson, List } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useSnackbar } from '@/context/SnackbarContext';
import { useTheme } from '@/hooks/useTheme';
import {
  buildExerciseCatalogueText,
  buildPlanSchemaText,
  EXERCISE_CATALOGUE_FILE_NAME,
  PLAN_SCHEMA_FILE_NAME,
} from '@/utils/aiWorkoutPlan/publicResources';
import { systemConfirmsCopy } from '@/utils/clipboardFeedback';
import { shareTextFile } from '@/utils/file';
import { handleError } from '@/utils/handleError';

type AssistantFilesSheetProps = {
  visible: boolean;
  onClose: () => void;
};

export function AssistantFilesSheet({ visible, onClose }: AssistantFilesSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (error) {
      handleError(error, 'AssistantFilesSheet', { snackbarMessage: t('common.error') });
    }
  };

  const copySchema = async () => {
    await Clipboard.setStringAsync(buildPlanSchemaText());
    if (!systemConfirmsCopy()) {
      showSnackbar('success', t('workouts.externalPlan.files.schemaCopied'));
    }
  };

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t('workouts.externalPlan.files.title')}
      subtitle={t('workouts.externalPlan.files.subtitle')}
      items={[
        {
          icon: List,
          iconColor: theme.colors.text.primary,
          title: t('workouts.externalPlan.files.exercises'),
          description: t('workouts.externalPlan.files.exercisesDescription'),
          keepOpenOnPress: true,
          onPress: () =>
            void run(() =>
              shareTextFile(
                EXERCISE_CATALOGUE_FILE_NAME,
                buildExerciseCatalogueText(),
                'application/json'
              )
            ),
        },
        {
          icon: FileJson,
          iconColor: theme.colors.text.primary,
          title: t('workouts.externalPlan.files.schema'),
          description: t('workouts.externalPlan.files.schemaDescription'),
          keepOpenOnPress: true,
          onPress: () =>
            void run(() =>
              shareTextFile(PLAN_SCHEMA_FILE_NAME, buildPlanSchemaText(), 'application/json')
            ),
        },
        {
          icon: Copy,
          iconColor: theme.colors.text.primary,
          title: t('workouts.externalPlan.files.copySchema'),
          description: t('workouts.externalPlan.files.copySchemaDescription'),
          keepOpenOnPress: true,
          onPress: () => void run(copySchema),
        },
      ]}
    />
  );
}
