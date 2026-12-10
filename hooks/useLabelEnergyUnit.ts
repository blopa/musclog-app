import { useCallback } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import type { EnergyUnit } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { inBackground } from '@/utils/inBackground';

export function useLabelEnergyUnit() {
  const { energyUnit, labelEnergyUnit: choice } = useSettings();
  const labelEnergyUnit: EnergyUnit = choice || energyUnit;

  const setLabelEnergyUnit = useCallback((unit: EnergyUnit) => {
    inBackground(SettingsService.set(SETTINGS.labelEnergyUnit, unit), 'useLabelEnergyUnit.set');
  }, []);

  return { labelEnergyUnit, setLabelEnergyUnit };
}
