import type { SpeechEngineChoice, SpeechLocalModelChoice } from '@/constants/settings';
import type { SpeechModelId } from '@/constants/speechModels';
import { MIN_ANDROID_ON_DEVICE_SPEECH_API, type SpeechPlatform } from '@/utils/voiceInput';

export type SpeechProvider = 'system' | 'browser' | 'local';

export type SystemSpeechProbe = {
  serviceAvailable: boolean;
  onDevice: boolean;
  /** null: the device did not say (iOS answers per language when recognition starts). */
  languageInstalled: boolean | null;
};

export type SpeechModelReading = {
  /** The store can run on this build (native module present, model published). */
  supported: boolean;
  /** The device has the memory this model needs. */
  deviceOk: boolean;
  installed: boolean;
};

export type SpeechAvailabilityInput = {
  platform: SpeechPlatform;
  choice: SpeechEngineChoice;
  preferredModel: SpeechLocalModelChoice;
  /** null while nothing has been read yet: treated as usable, the start-time checks still run. */
  system: SystemSpeechProbe | null;
  browserHasSpeech: boolean;
  models: Record<SpeechModelId, SpeechModelReading>;
};

export type SpeechReadiness = 'ready' | 'needsDownload' | 'needsSystemLanguage' | 'unavailable';

export type SpeechUnavailableReason =
  'platform' | 'systemNoService' | 'systemNotOnDevice' | 'localUnsupported' | 'localNotInstalled';

export type SpeechAvailability = {
  readiness: SpeechReadiness;
  provider: SpeechProvider | null;
  /** The installed model that will run, or the one a download would install. */
  model: SpeechModelId | null;
  reason: SpeechUnavailableReason | null;
};

export type SystemSpeechStatus =
  | { kind: 'ready'; provider: 'system' | 'browser' }
  | { kind: 'languageMissing' }
  | { kind: 'unavailable'; reason: SpeechUnavailableReason };

export type LocalSpeechStatus =
  | { kind: 'ready'; model: SpeechModelId }
  | { kind: 'needsDownload'; model: SpeechModelId }
  | { kind: 'unavailable'; reason: SpeechUnavailableReason };

const INSTALLED_ORDER: readonly SpeechModelId[] = ['base', 'small', 'tiny'];

const DOWNLOAD_ORDER: readonly SpeechModelId[] = ['base', 'tiny', 'small'];

export function systemSpeechStatus(input: SpeechAvailabilityInput): SystemSpeechStatus {
  const { OS, Version } = input.platform;

  if (OS === 'web') {
    return input.browserHasSpeech
      ? { kind: 'ready', provider: 'browser' }
      : { kind: 'unavailable', reason: 'platform' };
  }

  if (OS !== 'ios' && OS !== 'android') {
    return { kind: 'unavailable', reason: 'platform' };
  }

  if (OS === 'android' && Number(Version) < MIN_ANDROID_ON_DEVICE_SPEECH_API) {
    return { kind: 'unavailable', reason: 'systemNotOnDevice' };
  }

  const { system } = input;
  if (system) {
    if (!system.serviceAvailable) {
      return { kind: 'unavailable', reason: 'systemNoService' };
    }

    if (!system.onDevice) {
      return { kind: 'unavailable', reason: 'systemNotOnDevice' };
    }

    if (system.languageInstalled === false) {
      return { kind: 'languageMissing' };
    }
  }

  return { kind: 'ready', provider: 'system' };
}

export function installedSpeechModel(
  input: Pick<SpeechAvailabilityInput, 'models' | 'preferredModel'>
): SpeechModelId | null {
  const usable = (id: SpeechModelId) => {
    const reading = input.models[id];

    return reading.supported && reading.deviceOk && reading.installed;
  };

  if (input.preferredModel !== 'auto' && usable(input.preferredModel)) {
    return input.preferredModel;
  }

  return INSTALLED_ORDER.find(usable) ?? null;
}

export function downloadableSpeechModel(
  input: Pick<SpeechAvailabilityInput, 'models' | 'preferredModel'>
): SpeechModelId | null {
  const allowed = (id: SpeechModelId) => input.models[id].supported && input.models[id].deviceOk;

  if (input.preferredModel !== 'auto' && allowed(input.preferredModel)) {
    return input.preferredModel;
  }

  return DOWNLOAD_ORDER.find(allowed) ?? null;
}

export function localSpeechStatus(input: SpeechAvailabilityInput): LocalSpeechStatus {
  if (input.platform.OS !== 'ios' && input.platform.OS !== 'android') {
    return { kind: 'unavailable', reason: 'platform' };
  }

  const installed = installedSpeechModel(input);
  if (installed) {
    return { kind: 'ready', model: installed };
  }

  const downloadable = downloadableSpeechModel(input);
  if (downloadable) {
    return { kind: 'needsDownload', model: downloadable };
  }

  return { kind: 'unavailable', reason: 'localUnsupported' };
}

const UNAVAILABLE_AVAILABILITY = (reason: SpeechUnavailableReason): SpeechAvailability => ({
  readiness: 'unavailable',
  provider: null,
  model: null,
  reason,
});

export function deriveSpeechAvailability(input: SpeechAvailabilityInput): SpeechAvailability {
  const system = systemSpeechStatus(input);
  const local = localSpeechStatus(input);

  if (input.choice === 'system') {
    if (system.kind === 'ready') {
      return { readiness: 'ready', provider: system.provider, model: null, reason: null };
    }

    return system.kind === 'languageMissing'
      ? { readiness: 'needsSystemLanguage', provider: 'system', model: null, reason: null }
      : UNAVAILABLE_AVAILABILITY(system.reason);
  }

  if (input.choice === 'local') {
    if (local.kind === 'ready') {
      return { readiness: 'ready', provider: 'local', model: local.model, reason: null };
    }

    return local.kind === 'needsDownload'
      ? { readiness: 'needsDownload', provider: 'local', model: local.model, reason: null }
      : UNAVAILABLE_AVAILABILITY(local.reason);
  }

  if (system.kind === 'ready') {
    return { readiness: 'ready', provider: system.provider, model: null, reason: null };
  }

  if (local.kind === 'ready') {
    return { readiness: 'ready', provider: 'local', model: local.model, reason: null };
  }

  if (local.kind === 'needsDownload') {
    return { readiness: 'needsDownload', provider: 'local', model: local.model, reason: null };
  }

  if (system.kind === 'languageMissing') {
    return { readiness: 'needsSystemLanguage', provider: 'system', model: null, reason: null };
  }

  return UNAVAILABLE_AVAILABILITY(local.reason);
}

export function isSpeechReady(availability: SpeechAvailability): boolean {
  return availability.readiness === 'ready';
}

export function speechCanBeSetUp(availability: SpeechAvailability): boolean {
  return availability.readiness !== 'unavailable';
}

/** Android answers `en-US` where the app says `en`: a locale matches by its language subtag. */
export function systemLocaleInstalled(
  installedLocales: readonly string[],
  appLanguage: string
): boolean | null {
  if (installedLocales.length === 0) {
    return null;
  }

  const wanted = appLanguage.split(/[-_]/)[0]?.toLowerCase() ?? '';

  return installedLocales.some((locale) => locale.split(/[-_]/)[0]?.toLowerCase() === wanted);
}
