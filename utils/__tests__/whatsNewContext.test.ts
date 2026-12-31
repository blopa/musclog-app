import { SETTINGS } from '@/constants/settingDefinitions';
import { CycleRepository } from '@/database/repositories/CycleRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { refreshOnDeviceStatus } from '@/services/localModels/onDeviceStatusStore';
import { loadWhatsNewContext } from '@/utils/whatsNew/context';

jest.mock('@/database/repositories/CycleRepository', () => ({
  CycleRepository: { cycles: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));
jest.mock('@/services/cloud/cloudAvailability', () => ({ isCloudAvailable: () => true }));
jest.mock('@/services/localModels/onDeviceStatusStore', () => ({
  refreshOnDeviceStatus: jest.fn(),
}));
jest.mock('@/utils/onDeviceStatus', () => ({ hasLocalAiOption: () => true }));
jest.mock('@/utils/premium/premiumUiFlag', () => ({ isPremiumUiEnabled: () => true }));
jest.mock('@/utils/supporter/supporterAvailability', () => ({
  isSupporterSellingEnabled: () => true,
}));

const mockCycles = CycleRepository.cycles as jest.Mock;
const mockGet = SettingsService.get as jest.Mock;
const mockStatus = refreshOnDeviceStatus as jest.Mock;

beforeEach(() => {
  mockCycles.mockReturnValue({ fetch: async () => [{ isActive: true }] });
  mockStatus.mockResolvedValue({});
  mockGet.mockImplementation(async (setting) =>
    setting === SETTINGS.trackingFocus ? 'both' : false
  );
});

it('reads every fact about the person', async () => {
  await expect(loadWhatsNewContext()).resolves.toEqual({
    cycleTracking: true,
    premium: true,
    onDeviceAiPossible: true,
    supporter: true,
    dietBalance: true,
    trainingBalance: true,
    cloud: true,
  });
});

it('answers false only for what could not be read', async () => {
  mockCycles.mockImplementation(() => {
    throw new Error('database closed');
  });
  mockStatus.mockRejectedValue(new Error('no status'));

  await expect(loadWhatsNewContext()).resolves.toMatchObject({
    cycleTracking: false,
    onDeviceAiPossible: false,
    dietBalance: true,
    trainingBalance: true,
  });
});

it('answers false for both balances when the tracking focus cannot be read', async () => {
  mockGet.mockImplementation(async (setting) => {
    if (setting === SETTINGS.trackingFocus) {
      throw new Error('no settings');
    }

    return false;
  });

  await expect(loadWhatsNewContext()).resolves.toMatchObject({
    cycleTracking: true,
    dietBalance: false,
    trainingBalance: false,
  });
});
