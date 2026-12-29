import { AlertCircle, Check } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { TextButton } from 'platework/src/components/TextButton';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import CreateExerciseModal from '@/components/modals/CreateExerciseModal';
import ExercisesModal from '@/components/modals/ExercisesModal';
import { useTheme } from '@/hooks/useTheme';
import { readableExerciseName } from '@/utils/aiWorkoutPlan/resolveExercises';

export type ChosenExercise = { id: string; name: string; isNew: boolean };

type UnmatchedExercisesStepProps = {
  requested: readonly string[];
  choices: Readonly<Record<string, ChosenExercise>>;
  onChoose: (requested: string, exercise: ChosenExercise | null) => void;
};

type Panel = { kind: 'choose' | 'create'; requested: string };

export function UnmatchedExercisesStep({
  requested,
  choices,
  onChoose,
}: UnmatchedExercisesStepProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [panel, setPanel] = useState<Panel | null>(null);

  const settle = (
    name: string,
    { id, name: chosenName }: { id: string; name?: string | null },
    isNew: boolean
  ) => {
    onChoose(name, { id, name: chosenName ?? readableExerciseName(name), isNew });
    setPanel(null);
  };

  let modal = null;
  if (panel?.kind === 'choose') {
    modal = (
      <ExercisesModal
        visible
        onClose={() => setPanel(null)}
        onSelectExercise={(exercise) => settle(panel.requested, exercise, false)}
      />
    );
  } else if (panel?.kind === 'create') {
    modal = (
      <CreateExerciseModal
        visible
        initialName={readableExerciseName(panel.requested)}
        onClose={() => setPanel(null)}
        onCreated={(exercise) => settle(panel.requested, exercise, true)}
      />
    );
  }

  return (
    <View className="gap-3">
      <Text className="text-base text-text-secondary">
        {t('workouts.externalPlan.match.intro')}
      </Text>

      {requested.map((name) => {
        const chosen = choices[name];
        const label = readableExerciseName(name);
        const StatusIcon = chosen ? Check : AlertCircle;

        return (
          <SkinBox
            key={name}
            className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
          >
            <View className="flex-row items-center gap-3">
              <StatusIcon
                size={theme.iconSize.md}
                color={chosen ? theme.colors.accent.primary : theme.colors.status.warning}
              />
              <View className="min-w-0 flex-1">
                <Text className="text-base font-semibold text-text-primary">{label}</Text>
                {chosen && chosen.name !== label ? (
                  <Text className="text-sm text-text-secondary">{chosen.name}</Text>
                ) : null}
              </View>
              {chosen ? (
                <View className="shrink-0">
                  <TextButton
                    label={t('workoutImport.review.reset')}
                    accessibilityLabel={`${t('workoutImport.review.reset')}: ${label}`}
                    tone="muted"
                    onPress={() => onChoose(name, null)}
                  />
                </View>
              ) : null}
            </View>
            {chosen ? null : (
              <View className="flex-row flex-wrap gap-2">
                <View className="grow basis-[120px]">
                  <Button
                    label={t('workoutImport.review.choose')}
                    accessibilityLabel={`${t('workoutImport.review.chooseExercise')}: ${label}`}
                    variant="secondary"
                    size="sm"
                    width="full"
                    onPress={() => setPanel({ kind: 'choose', requested: name })}
                  />
                </View>
                <View className="grow basis-[120px]">
                  <Button
                    label={t('workoutImport.review.create')}
                    accessibilityLabel={`${t('workoutImport.review.createCustom')}: ${label}`}
                    variant="secondary"
                    size="sm"
                    width="full"
                    onPress={() => setPanel({ kind: 'create', requested: name })}
                  />
                </View>
              </View>
            )}
          </SkinBox>
        );
      })}

      {modal}
    </View>
  );
}
