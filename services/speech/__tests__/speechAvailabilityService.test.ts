import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { localSpeechModelStores } from '@/services/localModels/modelStore';
import {
  readSpeechAvailability,
  resolveLocalSpeechModelPath,
  speechModelDeviceOk,
  speechModelReading,
} from '@/services/speech/speechAvailabilityService';
import {
  getSystemSpeechProbe,
  refreshSystemSpeechProbe,
} from '@/services/speech/systemSpeechProbe';

jest.mock('expo-device', () => ({ __esModule: true, totalMemory: 8e9 }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));
jest.mock('@/services/localModels/modelStore', () => ({
  localSpeechModelStores: {
    tiny: { getSnapshot: jest.fn(), getInstalled: jest.fn() },
    base: { getSnapshot: jest.fn(), getInstalled: jest.fn() },
    small: { getSnapshot: jest.fn(), getInstalled: jest.fn() },
  },
}));
jest.mock('@/services/speech/systemSpeechProbe', () => ({
  getSystemSpeechProbe: jest.fn(),
  refreshSystemSpeechProbe: jest.fn(async () => undefined),
}));

type Store = { getSnapshot: jest.Mock; getInstalled: jest.Mock };

const device = Device as unknown as { totalMemory: number };
const platform = Platform as unknown as { OS: string };
const stores = localSpeechModelStores as unknown as Record<'tiny' | 'base' | 'small', Store>;
const getSetting = SettingsService.get as unknown as jest.Mock;
const probe = getSystemSpeechProbe as jest.Mock;

function snapshot(installed: boolean, supported = true) {
  return {
    supported,
    state: installed ? { kind: 'ready' } : { kind: 'notInstalled' },
    selection: {},
    updateAvailable: false,
    projectorInstalled: false,
  };
}

function setStores(installed: Partial<Record<'tiny' | 'base' | 'small', boolean>>) {
  for (const id of ['tiny', 'base', 'small'] as const) {
    stores[id].getSnapshot.mockReturnValue(snapshot(Boolean(installed[id])));
  }
}

function setSettings(engine: string, model: string) {
  getSetting.mockImplementation(async (definition: unknown) =>
    definition === SETTINGS.speechEngine ? engine : model
  );
}

describe('speechAvailabilityService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    platform.OS = 'ios';
    device.totalMemory = 8e9;
    probe.mockReturnValue({ serviceAvailable: true, onDevice: true, languageInstalled: true });
    setStores({});
    setSettings('auto', 'auto');
  });

  describe('speechModelDeviceOk', () => {
    it.each([
      ['ios', 2.5e9, { tiny: true, base: false, small: false }],
      ['ios', 3.5e9, { tiny: true, base: true, small: false }],
      ['android', 5.9e9, { tiny: true, base: true, small: false }],
      ['android', 6.5e9, { tiny: true, base: true, small: true }],
    ] as const)('on %s with %d bytes reports %j', (os, memory, expected) => {
      platform.OS = os;
      device.totalMemory = memory;

      expect({
        tiny: speechModelDeviceOk('tiny'),
        base: speechModelDeviceOk('base'),
        small: speechModelDeviceOk('small'),
      }).toEqual(expected);
    });

    it('refuses every model on web', () => {
      platform.OS = 'web';

      expect(speechModelDeviceOk('tiny')).toBe(false);
    });
  });

  describe('speechModelReading', () => {
    it('maps a ready snapshot to installed and combines it with device memory', () => {
      device.totalMemory = 3.5e9;

      expect(speechModelReading('base', snapshot(true) as never)).toEqual({
        supported: true,
        deviceOk: true,
        installed: true,
      });
      expect(speechModelReading('small', snapshot(false, false) as never)).toEqual({
        supported: false,
        deviceOk: false,
        installed: false,
      });
    });
  });

  describe('readSpeechAvailability', () => {
    it('refreshes the probe and reads the requested locale before deriving availability', async () => {
      await readSpeechAvailability('nl');

      expect(refreshSystemSpeechProbe).toHaveBeenCalledWith();
      expect(probe).toHaveBeenCalledWith('nl');
    });

    it('is ready on the system recognizer when auto and the service is available', async () => {
      await expect(readSpeechAvailability('en')).resolves.toEqual({
        readiness: 'ready',
        provider: 'system',
        model: null,
        reason: null,
      });
    });

    it('is ready on the installed local model when auto and the system has no service', async () => {
      probe.mockReturnValue({ serviceAvailable: false, onDevice: true, languageInstalled: null });
      setStores({ tiny: true });

      await expect(readSpeechAvailability('en')).resolves.toEqual({
        readiness: 'ready',
        provider: 'local',
        model: 'tiny',
        reason: null,
      });
    });

    it('needs a download when auto, nothing is installed and the device is capable', async () => {
      probe.mockReturnValue({ serviceAvailable: false, onDevice: true, languageInstalled: null });

      await expect(readSpeechAvailability('en')).resolves.toEqual({
        readiness: 'needsDownload',
        provider: 'local',
        model: 'base',
        reason: null,
      });
    });

    it('is unavailable on a low memory device with no system service', async () => {
      device.totalMemory = 1e9;
      probe.mockReturnValue({ serviceAvailable: false, onDevice: true, languageInstalled: null });

      await expect(readSpeechAvailability('en')).resolves.toEqual({
        readiness: 'unavailable',
        provider: null,
        model: null,
        reason: 'localUnsupported',
      });
    });

    it('reports the missing system language when the system is the only option', async () => {
      setSettings('system', 'auto');
      probe.mockReturnValue({ serviceAvailable: true, onDevice: true, languageInstalled: false });

      await expect(readSpeechAvailability('de')).resolves.toMatchObject({
        readiness: 'needsSystemLanguage',
        provider: 'system',
      });
    });

    it('uses the local model only when the local choice is set, even if the system works', async () => {
      setSettings('local', 'tiny');
      setStores({ tiny: true });

      await expect(readSpeechAvailability('en')).resolves.toMatchObject({
        readiness: 'ready',
        provider: 'local',
        model: 'tiny',
      });
    });
  });

  describe('resolveLocalSpeechModelPath', () => {
    it('returns the installed path of the preferred model', async () => {
      setSettings('local', 'small');
      setStores({ tiny: true, small: true });
      device.totalMemory = 8e9;
      stores.small.getInstalled.mockResolvedValue({ modelPath: '/models/small.bin' });

      await expect(resolveLocalSpeechModelPath()).resolves.toBe('/models/small.bin');
      expect(stores.tiny.getInstalled).not.toHaveBeenCalled();
    });

    it('returns the best installed model when the preference is auto', async () => {
      setStores({ base: true });
      stores.base.getInstalled.mockResolvedValue({ modelPath: '/models/base.bin' });

      await expect(resolveLocalSpeechModelPath()).resolves.toBe('/models/base.bin');
    });

    it('returns null when no model is installed', async () => {
      await expect(resolveLocalSpeechModelPath()).resolves.toBeNull();
      expect(stores.base.getInstalled).not.toHaveBeenCalled();
    });

    it('returns null when the chosen store reports no installed model', async () => {
      setStores({ tiny: true });
      stores.tiny.getInstalled.mockResolvedValue(null);

      await expect(resolveLocalSpeechModelPath()).resolves.toBeNull();
    });
  });
});
