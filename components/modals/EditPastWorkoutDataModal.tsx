import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { FormFooter } from 'platework/src/components/FormFooter';
import { GenericCard } from 'platework/src/components/GenericCard';
import { ListAddButton } from 'platework/src/components/ListAddButton';
import NewNumericalInput from 'platework/src/components/NewNumericalInput';
import { StepperInput } from 'platework/src/components/StepperInput';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import type { Units } from '@/constants/settings';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useTheme } from '@/hooks/useTheme';
import { isFormDirty } from '@/utils/formDirty';
import { handleError } from '@/utils/handleError';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';

type SetItem = {
  id: string;
  weight: number;
  reps: number;
  partialReps: number;
  rest: number;
  repsInReserve: number;
  rirRecorded?: boolean;
  isPR?: boolean;
};

const WEIGHT_STEP = 1;
const WEIGHT_FRACTION_DIGITS: Record<Units, number> = { metric: 2, imperial: 1 };

function stepWeight(weight: number, delta: number) {
  return Math.max(0, roundToDecimalPlaces(weight + delta, 2));
}

function SetCard({
  item,
  index,
  onChange,
  onRemove,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  units,
}: {
  units: Units;
  item: SetItem;
  index: number;
  onChange: (id: string, patch: Partial<SetItem>) => void;
  onRemove: (id: string) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
}) {
  const theme = useTheme();
  const accentStyle = item.isPR
    ? { borderLeftColor: theme.colors.accent.primary, borderLeftWidth: theme.borderWidth.thick6 }
    : { borderLeftColor: theme.colors.border.subtle, borderLeftWidth: theme.borderWidth.thin };
  const displayIndex = Number.isFinite(index) ? index + 1 : 1;

  const { t } = useTranslation();
  const weightFractionDigits = WEIGHT_FRACTION_DIGITS[units];
  const weightLabelKey =
    units === 'imperial' ? 'workoutDetail.inputs.weightLbs' : 'workoutDetail.inputs.weightKg';

  return (
    <View className="mb-4">
      <GenericCard variant="flat" containerStyle={accentStyle}>
        <View className="p-4">
          <View className="mb-4 flex-row items-center justify-between">
            <View className="flex-row items-center gap-2" style={{ flex: 1 }}>
              <View
                style={{
                  marginRight: theme.spacing.gap.sm,
                  alignItems: 'center',
                  gap: theme.spacing.gap.xs,
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.a11y.moveUp')}
                  onPress={onMoveUp}
                  disabled={isFirst}
                  hitSlop={8}
                  style={{ opacity: isFirst ? theme.colors.opacity.medium : 1 }}
                >
                  <ChevronIndicator
                    compact
                    icon={ChevronUp}
                    size={theme.iconSize.md}
                    color={theme.colors.accent.primary}
                    strokeWidth={theme.strokeWidth.medium}
                  />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.a11y.moveDown')}
                  onPress={onMoveDown}
                  disabled={isLast}
                  hitSlop={8}
                  style={{ opacity: isLast ? theme.colors.opacity.medium : 1 }}
                >
                  <ChevronIndicator
                    compact
                    icon={ChevronDown}
                    size={theme.iconSize.md}
                    color={theme.colors.accent.primary}
                    strokeWidth={theme.strokeWidth.medium}
                  />
                </Pressable>
              </View>
              <Text
                className="text-xs font-semibold"
                style={{
                  color: item.isPR ? theme.colors.accent.primary : theme.colors.text.secondary,
                }}
              >
                {t('workoutDetail.setLabel', { index: displayIndex })}
              </Text>
              {item.isPR ? (
                <View
                  style={{ backgroundColor: theme.colors.tint.primary10 }}
                  className="flex-row items-center rounded-tag px-2 py-0.5"
                >
                  <Text
                    style={{
                      color: theme.colors.accent.primary,
                      fontWeight: theme.typography.fontWeight.bold,
                    }}
                    className="text-[10px]"
                  >
                    {t('workoutDetail.prBadge')}
                  </Text>
                </View>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => onRemove(item.id)}
              className="flex-row items-center gap-1"
            >
              <Trash2 size={theme.iconSize.xs} color={theme.colors.status.error} />
              <Text className="text-xs font-semibold" style={{ color: theme.colors.status.error }}>
                {t('workoutDetail.remove')}
              </Text>
            </Pressable>
          </View>

          <View className="mb-4">
            <StepperInput
              label={t(weightLabelKey)}
              value={item.weight}
              step={WEIGHT_STEP}
              maxFractionDigits={weightFractionDigits}
              onIncrement={() =>
                onChange(item.id, { weight: stepWeight(item.weight, WEIGHT_STEP) })
              }
              onDecrement={() =>
                onChange(item.id, { weight: stepWeight(item.weight, -WEIGHT_STEP) })
              }
              onChangeValue={(weight) => onChange(item.id, { weight: Math.max(0, weight) })}
            />
          </View>

          <View className="mb-4 flex-row gap-4">
            <View className="flex-1">
              <NewNumericalInput
                label={t('workoutDetail.reps')}
                value={item.reps}
                onChange={(v) => onChange(item.id, { reps: v })}
                min={0}
                step={1}
                variant="compact"
              />
            </View>
            <View className="flex-1">
              <NewNumericalInput
                label={t('workoutDetail.partial')}
                value={item.partialReps}
                onChange={(v) => onChange(item.id, { partialReps: v })}
                min={0}
                step={1}
                variant="compact"
              />
            </View>
          </View>

          <View className="flex-row gap-4">
            <View className="flex-1">
              <NewNumericalInput
                label={t('workoutDetail.inputs.restSec')}
                value={item.rest}
                onChange={(v) => onChange(item.id, { rest: v })}
                min={0}
                step={5}
                variant="compact"
              />
            </View>
            <View className="flex-1">
              <NewNumericalInput
                label={
                  item.rirRecorded === false
                    ? t('common.joinDot', {
                        first: t('workoutDetail.rir'),
                        second: t('trainingFlow.unrated'),
                      })
                    : t('workoutDetail.rir')
                }
                value={item.repsInReserve}
                onChange={(v) => onChange(item.id, { repsInReserve: v, rirRecorded: true })}
                min={0}
                step={1}
                variant="compact"
              />
            </View>
          </View>
        </View>
      </GenericCard>
    </View>
  );
}

type EditPastWorkoutDataModalProps = {
  visible: boolean;
  onClose: () => void;
  onSave: (updatedSets: SetItem[]) => Promise<void> | void;
  workoutId: string;
  exerciseId: string;
  initialSets: SetItem[];
  units?: Units;
};

export default function EditPastWorkoutDataModal({
  visible,
  onClose,
  onSave,
  initialSets,
  exerciseId,
  units: unitsOverride,
}: EditPastWorkoutDataModalProps) {
  const theme = useTheme();
  const { unitsFor } = useExerciseUserSettings();
  const units = unitsOverride ?? unitsFor(exerciseId);
  const [sets, setSets] = useKeyedState<SetItem[]>(() => initialSets ?? [], [visible, initialSets]);
  const [isSaving, setIsSaving] = useState(false);
  const { t } = useTranslation();
  const guard = useDiscardGuard({
    visible,
    isDirty: isFormDirty(sets, initialSets ?? []),
    onDiscard: onClose,
  });

  const handleChange = (id: string, patch: Partial<SetItem>) => {
    setSets((s) => s.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleRemove = (id: string) => {
    setSets((s) => s.filter((it) => it.id !== id));
  };

  const handleAdd = () => {
    setSets((s) => {
      const previousSet = s[s.length - 1];
      const next: SetItem = previousSet
        ? {
            ...previousSet,
            id: String(Date.now()),
          }
        : {
            id: String(Date.now()),
            weight: 0,
            reps: 0,
            partialReps: 0,
            rest: 0,
            repsInReserve: 0,
            rirRecorded: false,
          };
      return [...s, next];
    });
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) {
      return;
    }

    setSets((s) => {
      const next = [...s];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });
  };

  const handleMoveDown = (index: number) => {
    setSets((s) => {
      if (index === s.length - 1) {
        return s;
      }

      const next = [...s];
      [next[index], next[index + 1]] = [next[index + 1], next[index]];
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));
    try {
      await onSave(sets);
      onClose();
      setIsSaving(false);
    } catch (err) {
      setIsSaving(false);
      handleError(err, 'EditPastWorkoutDataModal.handleSave', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={guard.requestClose}
      title={t('workoutDetail.editSetsTitle')}
      subtitle={''}
      footer={
        <FormFooter
          label={t('common.saveChanges')}
          onPress={handleSave}
          loading={isSaving}
          disabled={isSaving}
        />
      }
    >
      <View style={{ padding: theme.spacing.padding.base }}>
        {sets.map((item, index) => (
          <Animated.View
            key={item.id}
            layout={LinearTransition.springify().damping(35).stiffness(360)}
          >
            <SetCard
              item={item}
              index={index}
              onChange={handleChange}
              onRemove={handleRemove}
              onMoveUp={() => handleMoveUp(index)}
              onMoveDown={() => handleMoveDown(index)}
              isFirst={index === 0}
              isLast={index === sets.length - 1}
              units={units}
            />
          </Animated.View>
        ))}
        <View style={{ marginTop: theme.spacing.gap.base }}>
          <ListAddButton label={t('workoutDetail.addSet')} onPress={handleAdd} />
        </View>
      </View>
      <DiscardChangesModal {...guard.confirmationProps} />
    </FullScreenModal>
  );
}
