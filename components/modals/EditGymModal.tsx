import { Minus, Plus, X } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { Chip } from 'platework/src/components/Chip';
import { IconButton } from 'platework/src/components/IconButton';
import { StepperInput } from 'platework/src/components/StepperInput';
import { TextInput } from 'platework/src/components/TextInput';
import { type KeyedStatePrevious, useKeyedState } from 'platework/src/hooks/useKeyedState';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { EQUIPMENT_LABEL_KEYS } from '@/components/workout/restrictionLabelKeys';
import { WeightUnitOverridePicker } from '@/components/workout/WeightUnitOverridePicker';
import { useSnackbar } from '@/context/SnackbarContext';
import type { EquipmentType } from '@/database/models/Exercise';
import { GymService } from '@/database/services/GymService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import {
  defaultBarWeightKg,
  defaultPlates,
  defaultWeightIncrementKg,
  EQUIPMENT_TYPES,
  type GymPlate,
  type GymSnapshot,
  toStoredGymWeightKg,
} from '@/utils/gym';
import {
  displayToKg,
  kgToDisplay,
  resolveWeightUnits,
  type WeightUnitOverride,
} from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

import { ConfirmationModal } from './ConfirmationModal';
import { FullScreenModal } from './FullScreenModal';

type EditGymModalProps = {
  visible: boolean;
  onClose: () => void;
  gym: GymSnapshot | null;
  isFirstGym?: boolean;
};

type PlateRow = { weightKg: number; count: number };

const DISPLAY_DECIMALS = 2;
const roundDisplay = (value: number) =>
  Math.round(value * 10 ** DISPLAY_DECIMALS) / 10 ** DISPLAY_DECIMALS;
const INCREMENT_NUDGE = 0.5;
const PLATE_NUDGE = 0.25;

function whileOpen<T>(visible: boolean, seed: () => T) {
  return (previous: KeyedStatePrevious<T> | undefined) =>
    visible || previous === undefined ? seed() : previous.value;
}

export function EditGymModal({ visible, onClose, gym, isFirstGym = false }: EditGymModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const theme = useTheme();
  const { t } = useTranslation();
  const { units: accountUnits } = useSettings();
  const { locale } = useFormatAppNumber();
  const { showSnackbar } = useSnackbar();

  const gymId = gym?.id ?? null;
  const seedDeps = [visible, gymId, accountUnits];
  const pinnedUnit = gym?.weightUnit ?? null;
  const seedUnits = resolveWeightUnits({ account: accountUnits, gym: pinnedUnit });
  const [name, setName] = useKeyedState(
    whileOpen(visible, () => gym?.name ?? ''),
    seedDeps
  );
  const [barKg, setBarKg] = useKeyedState(
    whileOpen(visible, () => gym?.barWeightKg ?? defaultBarWeightKg(seedUnits)),
    seedDeps
  );
  const [incrementKg, setIncrementKg] = useKeyedState(
    whileOpen(visible, () => gym?.weightIncrementKg ?? defaultWeightIncrementKg(seedUnits)),
    seedDeps
  );
  const [plates, setPlates] = useKeyedState<PlateRow[]>(
    whileOpen(visible, () =>
      (gym?.plates ?? defaultPlates(seedUnits)).map(({ weightKg, count }) => ({
        weightKg,
        count,
      }))
    ),
    seedDeps
  );
  const [newPlateKg, setNewPlateKg] = useKeyedState(
    whileOpen(visible, () => 2 * defaultWeightIncrementKg(seedUnits)),
    seedDeps
  );
  const [equipment, setEquipment] = useKeyedState<EquipmentType[]>(
    whileOpen(visible, () => gym?.equipment ?? [...EQUIPMENT_TYPES]),
    seedDeps
  );
  const [unitChoice, setUnitChoice] = useKeyedState<WeightUnitOverride | null>(
    whileOpen(visible, () => pinnedUnit),
    seedDeps
  );
  const [isSaving, setIsSaving] = useSubModalVisibility(visible);
  const [isDeleteConfirmVisible, setIsDeleteConfirmVisible] = useSubModalVisibility(visible);

  const units = resolveWeightUnits({ account: accountUnits, gym: unitChoice });
  const unit = t(getWeightUnitI18nKey(units));
  const shown = (kg: number) => roundDisplay(kgToDisplay(kg, units));
  const nudged = (kg: number, delta: number, min: number) =>
    displayToKg(Math.max(min, roundDisplay(shown(kg) + delta)), units);
  const barStep = shown(defaultWeightIncrementKg(units));

  const showKg = (kg: number) => formatDisplayWeightKg(locale, units, kg);

  const setPlateCount = (weightKg: number, count: number) =>
    setPlates((current) =>
      current.map((plate) => (plate.weightKg === weightKg ? { ...plate, count } : plate))
    );

  const addPlate = () => {
    const weightKg = toStoredGymWeightKg(newPlateKg);
    if (!(weightKg > 0)) {
      return;
    }

    setPlates((current) =>
      current.some((plate) => plate.weightKg === weightKg)
        ? current
        : [...current, { weightKg, count: 2 }].sort((a, b) => b.weightKg - a.weightKg)
    );
  };

  const toggleEquipment = (type: EquipmentType) =>
    setEquipment((current) =>
      current.includes(type) ? current.filter((item) => item !== type) : [...current, type]
    );

  const handleSave = async () => {
    if (isSaving) {
      return;
    }

    setIsSaving(true);
    try {
      const input = {
        name,
        barWeightKg: barKg,
        plates: plates.filter((plate) => plate.count > 0) satisfies GymPlate[],
        weightIncrementKg: incrementKg,
        equipment,
        weightUnit: unitChoice,
      };
      if (gym) {
        await GymService.updateGym(gym.id, input);
      } else {
        await GymService.createGym(input, { makeActive: isFirstGym });
      }

      onClose();
    } catch {
      showSnackbar('error', t('workoutSettings.editGym.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!gym) {
      return;
    }

    setIsDeleteConfirmVisible(false);
    try {
      await GymService.deleteGym(gym.id);
      nested.closeAfterNested();
    } catch {
      showSnackbar('error', t('workoutSettings.editGym.saveFailed'));
    }
  };

  const sectionTitle = (text: string) => (
    <Text className="text-xl font-bold" style={{ color: theme.colors.text.primary }}>
      {text}
    </Text>
  );

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={gym ? t('workoutSettings.editGym.title') : t('workoutSettings.editGym.createTitle')}
      footer={
        <View className="flex-row items-stretch gap-3">
          {gym ? (
            <Button
              label={t('workoutSettings.editGym.delete')}
              variant="discard"
              size="sm"
              width="flex-1"
              onPress={() => setIsDeleteConfirmVisible(true)}
            />
          ) : null}
          <Button
            label={t('workoutSettings.editGym.save')}
            size="sm"
            width="flex-2"
            onPress={handleSave}
            loading={isSaving}
            disabled={isSaving}
          />
        </View>
      }
    >
      <View className="gap-6 px-4 pb-8 pt-4" testID="edit-gym-form">
        <TextInput
          label={t('workoutSettings.editGym.name')}
          value={name}
          onChangeText={setName}
          placeholder={t('workoutSettings.editGym.namePlaceholder')}
          selectTextOnFocus={false}
        />

        <View className="gap-2">
          <WeightUnitOverridePicker
            label={t('workoutSettings.editGym.unit')}
            defaultLabel={t('workoutSettings.editGym.unitDefault')}
            value={unitChoice}
            onChange={setUnitChoice}
          />
          <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('workoutSettings.editGym.unitHint')}
          </Text>
        </View>

        <View className="gap-3">
          <StepperInput
            label={t('workoutSettings.editGym.bar', { unit })}
            value={shown(barKg)}
            maxFractionDigits={DISPLAY_DECIMALS}
            step={barStep}
            unit={unit}
            onChangeValue={(value) => setBarKg(displayToKg(Math.max(0, value), units))}
            onIncrement={() => setBarKg((kg) => nudged(kg, barStep, 0))}
            onDecrement={() => setBarKg((kg) => nudged(kg, -barStep, 0))}
          />
          <StepperInput
            label={t('workoutSettings.editGym.increment', { unit })}
            value={shown(incrementKg)}
            maxFractionDigits={DISPLAY_DECIMALS}
            step={INCREMENT_NUDGE}
            unit={unit}
            onChangeValue={(value) => setIncrementKg(displayToKg(Math.max(0, value), units))}
            onIncrement={() => setIncrementKg((kg) => nudged(kg, INCREMENT_NUDGE, INCREMENT_NUDGE))}
            onDecrement={() =>
              setIncrementKg((kg) => nudged(kg, -INCREMENT_NUDGE, INCREMENT_NUDGE))
            }
          />
          <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('workoutSettings.editGym.incrementHint')}
          </Text>
        </View>

        <View className="gap-3">
          {sectionTitle(t('workoutSettings.editGym.plates'))}
          <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('workoutSettings.editGym.platesHint')}
          </Text>
          {plates.map((plate) => (
            <SkinBox
              key={plate.weightKg}
              className="flex-row items-center justify-between gap-3 rounded-control px-4 py-3"
              style={{ backgroundColor: theme.colors.background.card }}
            >
              <Text className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>
                {showKg(plate.weightKg)} {unit}
              </Text>
              <View className="flex-row items-center gap-3">
                <IconButton
                  icon={Minus}
                  size="sm"
                  variant="elevated"
                  onPress={() => setPlateCount(plate.weightKg, Math.max(0, plate.count - 2))}
                  accessibilityLabel={t('workoutSettings.editGym.fewerPlates', {
                    weight: showKg(plate.weightKg),
                    unit,
                  })}
                />
                <Text
                  className="min-w-[2.5rem] text-center text-lg"
                  style={{ color: theme.colors.text.primary }}
                >
                  {plate.count}
                </Text>
                <IconButton
                  icon={Plus}
                  size="sm"
                  variant="elevated"
                  onPress={() => setPlateCount(plate.weightKg, plate.count + 2)}
                  accessibilityLabel={t('workoutSettings.editGym.morePlates', {
                    weight: showKg(plate.weightKg),
                    unit,
                  })}
                />
                <IconButton
                  icon={X}
                  size="sm"
                  variant="ghost"
                  color={theme.colors.text.secondary}
                  onPress={() =>
                    setPlates((current) =>
                      current.filter((item) => item.weightKg !== plate.weightKg)
                    )
                  }
                  accessibilityLabel={t('workoutSettings.editGym.removePlate', {
                    weight: showKg(plate.weightKg),
                    unit,
                  })}
                />
              </View>
            </SkinBox>
          ))}

          <StepperInput
            label={t('workoutSettings.editGym.plateWeight', { unit })}
            value={shown(newPlateKg)}
            maxFractionDigits={DISPLAY_DECIMALS}
            step={PLATE_NUDGE}
            unit={unit}
            onChangeValue={(value) => setNewPlateKg(displayToKg(Math.max(0, value), units))}
            onIncrement={() => setNewPlateKg((kg) => nudged(kg, PLATE_NUDGE, PLATE_NUDGE))}
            onDecrement={() => setNewPlateKg((kg) => nudged(kg, -PLATE_NUDGE, PLATE_NUDGE))}
          />
          <View className="flex-row gap-3">
            <Button
              label={t('workoutSettings.editGym.addPlate')}
              icon={Plus}
              variant="outline"
              size="sm"
              width="flex-1"
              onPress={addPlate}
            />
            <Button
              label={t('workoutSettings.editGym.resetPlates')}
              variant="outline"
              size="sm"
              width="flex-1"
              onPress={() => setPlates(defaultPlates(units))}
            />
          </View>
        </View>

        <View className="gap-3">
          {sectionTitle(t('workoutSettings.editGym.equipment'))}
          <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('workoutSettings.editGym.equipmentHint')}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {EQUIPMENT_TYPES.map((type) => {
              const selected = equipment.includes(type);
              return (
                <Chip
                  key={type}
                  role="checkbox"
                  selected={selected}
                  onPress={() => toggleEquipment(type)}
                  label={t(EQUIPMENT_LABEL_KEYS[type])}
                />
              );
            })}
          </View>
        </View>
      </View>

      <NestedModalScope closer={nested}>
        {isDeleteConfirmVisible ? (
          <ConfirmationModal
            visible={isDeleteConfirmVisible}
            onClose={() => setIsDeleteConfirmVisible(false)}
            onConfirm={handleDelete}
            title={t('workoutSettings.editGym.deleteTitle')}
            message={t('workoutSettings.editGym.deleteMessage')}
            confirmLabel={t('workoutSettings.editGym.delete')}
            variant="destructive"
          />
        ) : null}
      </NestedModalScope>
    </FullScreenModal>
  );
}
