import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { SmartCameraRoundButton } from '@/components/SmartCameraActions';
import type { EnergyUnit } from '@/constants/settings';
import { useTheme } from '@/hooks/useTheme';

const ENERGY_UNIT_LABEL_KEYS: Record<EnergyUnit, string> = {
  kcal: 'common.energyUnit.kcal',
  kj: 'common.energyUnit.kj',
};

type LabelEnergyUnitButtonProps = {
  unit: EnergyUnit;
  onChange: (unit: EnergyUnit) => void;
};

export function LabelEnergyUnitButton({ unit, onChange }: LabelEnergyUnitButtonProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const unitText = t(ENERGY_UNIT_LABEL_KEYS[unit]);

  return (
    <SmartCameraRoundButton
      accessibilityLabel={t('food.aiCamera.labelEnergyUnit', { unit: unitText })}
      onPress={() => onChange(unit === 'kj' ? 'kcal' : 'kj')}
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
