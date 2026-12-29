import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { TextInput } from 'platework/src/components/TextInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import {
  LABEL_ENERGY_CHOICES,
  type LabelEnergyControl,
  labelEnergyText,
} from '@/components/camera/LabelEnergyUnitButton';
import type { LabelEnergyUnitChoice } from '@/constants/settings';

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
  const [unit, setUnit] = useState(labelEnergy.unit);

  const handleApply = () => {
    labelEnergy.onChange(unit);
    onApply(note.trim());
  };

  return (
    <AiContextSheet
      visible={visible}
      onClose={onClose}
      onApply={handleApply}
      title={t('food.aiLabelContext.title')}
    >
      <View className="gap-2">
        <Text className="text-sm font-semibold text-text-primary">
          {t('food.aiLabelContext.energyUnit')}
        </Text>
        <SegmentedControl
          options={LABEL_ENERGY_CHOICES.map((choice) => ({
            label: labelEnergyText(choice, t),
            value: choice,
          }))}
          value={unit}
          onValueChange={(value) => setUnit(value as LabelEnergyUnitChoice)}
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
