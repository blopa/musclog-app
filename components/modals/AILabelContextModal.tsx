import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import type { LabelEnergyControl } from '@/components/camera/LabelEnergyUnitButton';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { TextInput } from '@/components/theme/TextInput';
import { ENERGY_UNIT_LABEL_KEYS, ENERGY_UNIT_OPTIONS, type EnergyUnit } from '@/constants/settings';

import { AiContextSheet } from './AiContextSheet';

type AILabelContextModalProps = {
  visible: boolean;
  onClose: () => void;
  onApply: (note: string) => void;
  initialNote?: string;
  labelEnergy: LabelEnergyControl;
};

export function AILabelContextModal({
  visible,
  onClose,
  onApply,
  initialNote = '',
  labelEnergy,
}: AILabelContextModalProps) {
  const { t } = useTranslation();
  const [note, setNote] = useState(initialNote);

  return (
    <AiContextSheet
      visible={visible}
      onClose={onClose}
      onApply={() => onApply(note.trim())}
      title={t('food.aiLabelContext.title')}
    >
      <View className="gap-2">
        <Text className="text-sm font-semibold text-text-primary">
          {t('food.aiLabelContext.energyUnit')}
        </Text>
        <SegmentedControl
          options={ENERGY_UNIT_OPTIONS.map((unit) => ({
            label: t(ENERGY_UNIT_LABEL_KEYS[unit]),
            value: unit,
          }))}
          value={labelEnergy.unit}
          onValueChange={(value) => labelEnergy.onChange(value as EnergyUnit)}
        />
      </View>

      <TextInput
        label={t('food.aiLabelContext.note')}
        placeholder={t('food.aiLabelContext.placeholder')}
        value={note}
        multiline
        numberOfLines={3}
        onChangeText={setNote}
      />

      <AiOutputNotice kind="import" />
    </AiContextSheet>
  );
}
