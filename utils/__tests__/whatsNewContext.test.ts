import { SETTINGS } from '@/constants/settingDefinitions';
import { CycleRepository } from '@/database/repositories/CycleRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { AiService } from '@/services/AiService';
import { refreshOnDeviceStatus } from '@/services/localModels/onDeviceStatusStore';
import { textReader } from '@/services/textReader';
import { loadWhatsNewContext } from '@/utils/whatsNew/context';

let mockHasCamera = true;
let mockLiveSupported = true;
let mockCanReadText = true;
let mockRequired = true;

jest.mock('@/components/CameraView', () => ({ readDeviceHasCamera: () => mockHasCamera }));
jest.mock('@/utils/liveLabelSupport', () => ({
  get isLiveLabelSupported() {
    return mockLiveSupported;
  },
}));
jest.mock('@/services/AiService', () => ({
  AiService: { hasConfiguredProvider: jest.fn() },
}));
jest.mock('@/database/repositories/CycleRepository', () => ({
  CycleRepository: { cycles: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));
jest.mock('@/services/cloud/cloudAvailability', () => ({ isCloudAvailable: () => true }));
jest.mock('@/services/textReader', () => ({
  isTextReaderDownloadable: true,
  get isTextReaderRequired() {
    return mockRequired;
  },
  textReader: { refresh: jest.fn(async () => undefined), getSnapshot: () => mockCanReadText },
}));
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
const mockHasAi = AiService.hasConfiguredProvider as jest.Mock;

const UNLOCKED = { isNutritionLocked: false };

beforeEach(() => {
  mockHasCamera = true;
  mockLiveSupported = true;
  mockCanReadText = true;
  mockRequired = true;
  mockHasAi.mockResolvedValue(false);
  mockCycles.mockReturnValue({ fetch: async () => [{ isActive: true }] });
  mockStatus.mockResolvedValue({});
  mockGet.mockImplementation(async (setting) =>
    setting === SETTINGS.trackingFocus ? 'both' : false
  );
});

it('reads every fact about the person', async () => {
  await expect(loadWhatsNewContext(UNLOCKED)).resolves.toEqual({
    cycleTracking: true,
    premium: true,
    onDeviceAiPossible: true,
    supporter: true,
    dietBalance: true,
    trainingBalance: true,
    cloud: true,
    labelScanWithoutAi: true,
    labelReaderMissing: false,
  });
});

it('treats a locked nutrition area as hidden intake', async () => {
  await expect(loadWhatsNewContext({ isNutritionLocked: true })).resolves.toMatchObject({
    dietBalance: false,
    trainingBalance: true,
  });
});

it('announces the label reader to someone whose phone needs it and has none', async () => {
  mockCanReadText = false;

  await expect(loadWhatsNewContext(UNLOCKED)).resolves.toMatchObject({ labelReaderMissing: true });
});

it('does not announce the label reader where the phone reads labels without it', async () => {
  mockCanReadText = false;
  mockRequired = false;

  await expect(loadWhatsNewContext(UNLOCKED)).resolves.toMatchObject({ labelReaderMissing: false });
});

it('says nothing about the label reader when the phone cannot be asked about it', async () => {
  mockCanReadText = false;
  jest.mocked(textReader.refresh).mockRejectedValueOnce(new Error('no reader'));

  await expect(loadWhatsNewContext(UNLOCKED)).resolves.toMatchObject({
    labelReaderMissing: false,
    labelScanWithoutAi: false,
  });
});

const labelScan = async () => (await loadWhatsNewContext(UNLOCKED)).labelScanWithoutAi;

it('does not announce label scan to someone with AI set up', async () => {
  mockHasAi.mockResolvedValue(true);

  await expect(labelScan()).resolves.toBe(false);
});

it('does not announce label scan when the AI setup cannot be read', async () => {
  mockHasAi.mockRejectedValue(new Error('no secure store'));

  await expect(labelScan()).resolves.toBe(false);
});

it('does not announce label scan where the phone cannot read one live', async () => {
  mockLiveSupported = false;

  await expect(labelScan()).resolves.toBe(false);
});

it('does not announce label scan on a device without a camera', async () => {
  mockHasCamera = false;

  await expect(labelScan()).resolves.toBe(false);
});

it('does not announce label scan to someone who only tracks workouts', async () => {
  mockGet.mockImplementation(async (setting) =>
    setting === SETTINGS.trackingFocus ? 'workout' : false
  );

  await expect(labelScan()).resolves.toBe(false);
});

it('answers false only for what could not be read', async () => {
  mockCycles.mockImplementation(() => {
    throw new Error('database closed');
  });
  mockStatus.mockRejectedValue(new Error('no status'));

  await expect(loadWhatsNewContext(UNLOCKED)).resolves.toMatchObject({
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

  await expect(loadWhatsNewContext(UNLOCKED)).resolves.toMatchObject({
    cycleTracking: true,
    dietBalance: false,
    trainingBalance: false,
  });
});
