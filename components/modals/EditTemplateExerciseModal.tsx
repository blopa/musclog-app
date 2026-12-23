import { ArrowRightLeft, Dumbbell, Flame, Repeat2, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { Button } from '@/components/theme/Button';
import { FormFooter } from '@/components/theme/FormFooter';
import { ListAddButton } from '@/components/theme/ListAddButton';
import {
  ProgressionRuleRow,
  ProgressionRuleSheet,
} from '@/components/workout/ProgressionRuleEditor';
import { SET_TYPE_KEYS, TemplateSetCard } from '@/components/workout/template/TemplateSetCard';
import type { Units } from '@/constants/settings';
import type { ProgressionRule } from '@/utils/progressionRuleSchema';
import { trainingRules } from '@/utils/rules/training';
import type { ExerciseMetadata, TemplateSetDetail } from '@/utils/workout';

import { FullScreenModal } from './FullScreenModal';
import { SwapTemplateExerciseModal } from './SwapTemplateExerciseModal';

const SET_TYPE_ICONS = { normal: Dumbbell, warmup: Flame, drop_set: Repeat2 } as const;

type Props = {
  visible: boolean;
  onClose: () => void;
  exerciseName: string;
  metadata: Pick<ExerciseMetadata, 'exerciseId' | 'sets' | 'isBodyweight' | 'progression'>;
  units: Units;
  onChangeSets: (sets: TemplateSetDetail[]) => void;
  onChangeProgression: (progression: ProgressionRule | null) => void;
  onSwap: (exerciseId: string) => void;
  onRemove?: () => void;
};

export function EditTemplateExerciseModal({
  visible,
  onClose,
  exerciseName,
  metadata,
  units,
  onChangeSets,
  onChangeProgression,
  onSwap,
  onRemove,
}: Props) {
  const { t } = useTranslation();
  const [typeIndex, setTypeIndex] = useState<number | null>(null);
  const [isRuleVisible, setIsRuleVisible] = useState(false);
  const [isSwapVisible, setIsSwapVisible] = useState(false);
  const { sets } = metadata;

  const patchSet = (index: number, patch: Partial<TemplateSetDetail>) =>
    onChangeSets(sets.map((set, i) => (i === index ? { ...set, ...patch } : set)));

  const addSet = () => {
    const last = sets[sets.length - 1] ?? {
      reps: trainingRules.templateSetDefaults.reps,
      weight: 0,
      restTimeAfter: trainingRules.templateSetDefaults.restSeconds,
    };
    onChangeSets([...sets, { ...last }]);
  };

  return (
    <FullScreenModal
      footer={<FormFooter label={t('optionsSelector.done')} onPress={onClose} />}
      onClose={onClose}
      subtitle={exerciseName}
      title={t('createWorkout.editExercise.title')}
      visible={visible}
    >
      <View className="gap-3 px-4 py-4">
        {sets.map((set, index) => (
          <TemplateSetCard
            canRemove={sets.length > 1}
            key={`${metadata.exerciseId}-${index}-${sets.length}`}
            number={index + 1}
            onChange={(patch) => patchSet(index, patch)}
            onPressType={() => setTypeIndex(index)}
            onRemove={() => onChangeSets(sets.filter((_, i) => i !== index))}
            set={set}
            showLoad={!metadata.isBodyweight}
            units={units}
          />
        ))}
        <ListAddButton label={t('createWorkout.editExercise.addSet')} onPress={addSet} />
        <View className="mt-3">
          <ProgressionRuleRow value={metadata.progression} onPress={() => setIsRuleVisible(true)} />
        </View>
        <Button
          icon={ArrowRightLeft}
          label={t('createWorkout.editExercise.swap')}
          onPress={() => setIsSwapVisible(true)}
          variant="outline"
          width="full"
        />
        {onRemove ? (
          <Button
            icon={Trash2}
            label={t('workouts.planReview.remove')}
            onPress={onRemove}
            variant="outline"
            width="full"
          />
        ) : null}
      </View>
      <BottomPopUpMenu
        items={(['normal', 'warmup', 'drop_set'] as const).map((value) => ({
          icon: SET_TYPE_ICONS[value],
          title: t(SET_TYPE_KEYS[value]),
          onPress: () => {
            if (typeIndex !== null) {
              patchSet(typeIndex, { setType: value });
            }
          },
        }))}
        onClose={() => setTypeIndex(null)}
        title={t('workouts.addExercise.setType.label')}
        visible={typeIndex !== null}
      />
      {isRuleVisible ? (
        <ProgressionRuleSheet
          exerciseName={exerciseName}
          onChange={onChangeProgression}
          onClose={() => setIsRuleVisible(false)}
          plannedWeightKg={sets[0]?.weight}
          units={units}
          value={metadata.progression}
        />
      ) : null}
      {isSwapVisible ? (
        <SwapTemplateExerciseModal
          currentExerciseId={metadata.exerciseId}
          onClose={() => setIsSwapVisible(false)}
          onSwap={onSwap}
          visible={isSwapVisible}
        />
      ) : null}
    </FullScreenModal>
  );
}
