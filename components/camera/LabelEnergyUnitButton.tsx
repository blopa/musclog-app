import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { SmartCameraRoundButton } from '@/components/SmartCameraActions';
import { ENERGY_UNIT_LABEL_KEYS, type LabelEnergyUnitChoice } from '@/constants/settings';
import { useTheme } from '@/hooks/useTheme';

export const LABEL_ENERGY_CHOICES: readonly LabelEnergyUnitChoice[] = ['', 'kcal', 'kj'];

export function labelEnergyText(choice: LabelEnergyUnitChoice, t: TFunction): string {
  return choice ? t(ENERGY_UNIT_LABEL_KEYS[choice]) : t('food.aiLabelContext.energyAuto');
}

export type LabelEnergyControl = {
  unit: LabelEnergyUnitChoice;
  onChange: (unit: LabelEnergyUnitChoice) => void;
};

export function LabelEnergyUnitButton({ unit, onChange }: LabelEnergyControl) {
  const theme = useTheme();
  const { t } = useTranslation();
  const unitText = labelEnergyText(unit, t);
  const nextChoice =
    LABEL_ENERGY_CHOICES[(LABEL_ENERGY_CHOICES.indexOf(unit) + 1) % LABEL_ENERGY_CHOICES.length];

  return (
    <SmartCameraRoundButton
      accessibilityLabel={t('food.aiCamera.labelEnergyUnit', { unit: unitText })}
      onPress={() => onChange(nextChoice)}
    >
      <Text
        className="text-xs font-semibold"
        maxFontSizeMultiplier={1.3}
        numberOfLines={1}
        style={{ color: theme.colors.text.alwaysWhite }}
      >
        {unitText}
      </Text>
    </SmartCameraRoundButton>
  );
}
