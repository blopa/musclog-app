import { Save } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import NewNumericalInput from '@/components/theme/NewNumericalInput';
import { Slider } from '@/components/theme/Slider';
import type { Units } from '@/constants/settings';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { getWeightUnitI18nKey } from '@/utils/units';

type LogSetPerformanceModalProps = {
  visible: boolean;
  onClose: () => void;
  exerciseName: string;
  setLabel: string;
  weight: number;
  reps: number;
  partials?: string | number;
  repsInReserve?: number;
  initialRpe?: number;
  onConfirm?: (data: {
    rpe: number;
    weight: number;
    reps: number;
    partials: number;
    repsInReserve: number;
  }) => void;
  isSaving?: boolean;
  onEditSetDetails?: (data: {
    weight: number;
    reps: number;
    partials: number;
    repsInReserve: number;
  }) => void;
  weightStep?: number;
  units?: Units;
};

type StatCardProps = {
  label: string;
  value: string | number;
  suffix?: string;
  muted?: boolean;
};

function StatCard({ label, value, suffix, muted }: StatCardProps) {
  const theme = useTheme();
  return (
    <SkinBox className="flex-1 rounded-card border border-border-accent bg-bg-tint p-4">
      <Text className="mb-1 text-xs font-semibold text-text-secondary">{label}</Text>
      <View className="flex-row items-baseline gap-1">
        <Text
          className="text-3xl font-bold tabular-nums"
          style={{ color: muted ? theme.colors.text.tertiary : theme.colors.text.primary }}
        >
          {value}
        </Text>
        {suffix ? <Text className="text-sm font-medium text-text-secondary">{suffix}</Text> : null}
      </View>
    </SkinBox>
  );
}

export function LogSetPerformanceModal({
  visible,
  onClose,
  exerciseName,
  setLabel,
  weight: initialWeight,
  reps: initialReps,
  partials: initialPartials = '-',
  repsInReserve: initialRepsInReserve = 0,
  initialRpe = 8,
  onConfirm,
  isSaving = false,
  onEditSetDetails,
  weightStep = 0.5,
  units: unitsOverride,
}: LogSetPerformanceModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { units: accountUnits } = useSettings();
  const units = unitsOverride ?? accountUnits;
  const weightUnitKey = getWeightUnitI18nKey(units);
  const valuesKey = visible
    ? JSON.stringify([
        initialWeight,
        initialReps,
        initialPartials,
        initialRepsInReserve,
        initialRpe,
      ])
    : undefined;
  const initialPartialsValue = typeof initialPartials === 'number' ? initialPartials : 0;
  const [rpe, setRpe] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initialRpe : previous.value),
    [valuesKey]
  );
  const [weight, setWeight] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initialWeight : previous.value),
    [valuesKey]
  );
  const [reps, setReps] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initialReps : previous.value),
    [valuesKey]
  );
  const [partials, setPartials] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initialPartialsValue : previous.value),
    [valuesKey]
  );
  const [repsInReserve, setRepsInReserve] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? initialRepsInReserve : previous.value),
    [valuesKey]
  );

  const handleConfirm = () => {
    onConfirm?.({ rpe, weight, reps, partials, repsInReserve });
  };

  // Web-specific ScrollView styles to prevent browser gestures
  const webScrollViewStyle =
    Platform.OS === 'web'
      ? ({
          // Allow vertical scrolling but prevent horizontal browser gestures
          touchAction: 'pan-y',
        } as any)
      : {};

  // Web-specific styles to allow horizontal gestures on slider area
  const webSliderContainerStyle =
    Platform.OS === 'web'
      ? ({
          // Allow horizontal panning for slider, preventing browser swipe gesture
          touchAction: 'pan-x pan-y',
        } as any)
      : {};

  const footer = (
    <View className="flex-row items-stretch gap-3">
      <Button
        label={t('logSetPerformance.cancel')}
        variant="outline"
        size="sm"
        width="flex-1"
        onPress={onClose}
        disabled={isSaving}
      />
      <Button
        label={t('logSetPerformance.logSet')}
        icon={Save}
        size="sm"
        width="flex-2"
        onPress={handleConfirm}
        loading={isSaving}
        disabled={isSaving}
      />
    </View>
  );

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t('logSetPerformance.title')}
      subtitle={t('common.joinBullet', { first: setLabel, second: exerciseName })}
      footer={footer}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={webScrollViewStyle}
        contentContainerStyle={{
          paddingBottom: theme.spacing.padding.xl,
        }}
      >
        <View className="gap-6">
          <View className="flex-row gap-3">
            <View className="flex-1">
              <NewNumericalInput
                label={`${t('workoutSession.weight')} (${t(weightUnitKey)})`}
                value={weight}
                onChange={setWeight}
                min={0}
                step={weightStep}
              />
            </View>
            <View className="flex-1">
              <NewNumericalInput
                label={t('workoutSession.reps')}
                value={reps}
                onChange={setReps}
                min={0}
                step={1}
              />
            </View>
          </View>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <NewNumericalInput
                label={t('workoutSession.partials')}
                value={partials}
                onChange={setPartials}
                min={0}
                step={1}
              />
            </View>
            <View className="flex-1">
              <NewNumericalInput
                label={t('editSetDetails.repsInReserve')}
                value={repsInReserve}
                onChange={setRepsInReserve}
                min={0}
                step={1}
              />
            </View>
          </View>

          <SkinBox className="rounded-card border border-border-accent bg-bg-tint p-5">
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-sm font-semibold text-text-secondary">
                {t('logSetPerformance.difficulty')}
              </Text>
              <Text
                className="text-2xl font-bold tabular-nums"
                style={{ color: theme.colors.accent.primary }}
              >
                {rpe}
              </Text>
            </View>

            <View className="mb-2" style={webSliderContainerStyle}>
              <Slider
                value={rpe}
                min={1}
                max={10}
                onChange={setRpe}
                trackColor={theme.colors.background.card}
                thumbColor={theme.colors.background.alwaysWhite}
              />
            </View>

            <View className="flex-row justify-between">
              <Text
                className="font-medium text-text-secondary"
                style={{ fontSize: theme.typography.fontSize.xs }}
              >
                {t('logSetPerformance.easy')}
              </Text>
              <Text
                className="font-medium text-text-secondary"
                style={{ fontSize: theme.typography.fontSize.xs }}
              >
                {t('logSetPerformance.moderate')}
              </Text>
              <Text
                className="font-medium text-text-secondary"
                style={{ fontSize: theme.typography.fontSize.xs }}
              >
                {t('logSetPerformance.failure')}
              </Text>
            </View>
          </SkinBox>
        </View>
      </ScrollView>
    </BottomPopUpMenu>
  );
}
