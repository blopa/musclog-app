import { act, renderHook } from '@testing-library/react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useLabelEnergyUnit } from '@/hooks/useLabelEnergyUnit';
import { useSettings } from '@/hooks/useSettings';

jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn(async () => undefined) },
}));

const mockSettings = useSettings as jest.Mock;

const withSettings = (labelEnergyUnit: string, energyUnit: 'kcal' | 'kj') =>
  mockSettings.mockReturnValue({ labelEnergyUnit, energyUnit });

describe('useLabelEnergyUnit', () => {
  beforeEach(() => jest.clearAllMocks());

  it('follows the energy unit setting when no choice is stored', () => {
    withSettings('', 'kj');

    const { result } = renderHook(() => useLabelEnergyUnit());

    expect(result.current.labelEnergyUnit).toBe('kj');
  });

  it('prefers a stored choice over the energy unit setting', () => {
    withSettings('kcal', 'kj');

    const { result } = renderHook(() => useLabelEnergyUnit());

    expect(result.current.labelEnergyUnit).toBe('kcal');
  });

  it('saves the chosen unit under its own setting', () => {
    withSettings('', 'kcal');

    const { result } = renderHook(() => useLabelEnergyUnit());
    act(() => result.current.setLabelEnergyUnit('kj'));

    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.labelEnergyUnit, 'kj');
  });
});
