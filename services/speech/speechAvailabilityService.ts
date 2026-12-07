import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SPEECH_MODEL_IDS, SPEECH_MODELS, type SpeechModelId } from '@/constants/speechModels';
import { SettingsService } from '@/database/services/SettingsService';
import type { LocalModelSnapshot } from '@/services/localModels/modelStore';
import { localSpeechModelStores } from '@/services/localModels/modelStore';
import {
  getSystemSpeechProbe,
  refreshSystemSpeechProbe,
} from '@/services/speech/systemSpeechProbe';
import { evaluateLocalModelDevice } from '@/utils/localModels/deviceGate';
import {
  deriveSpeechAvailability,
  installedSpeechModel,
  type SpeechAvailability,
  type SpeechModelReading,
} from '@/utils/speechAvailability';
import { browserHasSpeechRecognition } from '@/utils/voiceInput';

export function speechModelDeviceOk(id: SpeechModelId): boolean {
  return evaluateLocalModelDevice({
    platform: Platform.OS,
    totalMemoryBytes: Device.totalMemory,
    cpuArchitectures: null,
    minRamBytes: SPEECH_MODELS[id].minRamBytes,
  }).ok;
}

export function speechModelReading(
  id: SpeechModelId,
  snapshot: LocalModelSnapshot
): SpeechModelReading {
  return {
    supported: snapshot.supported,
    deviceOk: speechModelDeviceOk(id),
    installed: snapshot.state.kind === 'ready',
  };
}

export function readSpeechModelReadings(): Record<SpeechModelId, SpeechModelReading> {
  return Object.fromEntries(
    SPEECH_MODEL_IDS.map((id) => [
      id,
      speechModelReading(id, localSpeechModelStores[id].getSnapshot()),
    ])
  ) as Record<SpeechModelId, SpeechModelReading>;
}

export async function readSpeechAvailability(locale: string): Promise<SpeechAvailability> {
  await refreshSystemSpeechProbe();
  const [choice, preferredModel] = await Promise.all([
    SettingsService.get(SETTINGS.speechEngine),
    SettingsService.get(SETTINGS.speechLocalModel),
  ]);

  return deriveSpeechAvailability({
    platform: Platform,
    choice,
    preferredModel,
    system: getSystemSpeechProbe(locale),
    browserHasSpeech: browserHasSpeechRecognition(),
    models: readSpeechModelReadings(),
  });
}

export async function resolveLocalSpeechModelPath(): Promise<string | null> {
  const preferredModel = await SettingsService.get(SETTINGS.speechLocalModel);
  const id = installedSpeechModel({ models: readSpeechModelReadings(), preferredModel });
  if (!id) {
    return null;
  }

  const installed = await localSpeechModelStores[id].getInstalled();

  return installed?.modelPath ?? null;
}
