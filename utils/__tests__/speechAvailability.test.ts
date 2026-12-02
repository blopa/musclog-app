import type { SpeechModelId } from '@/constants/speechModels';
import {
  deriveSpeechAvailability,
  installedSpeechModel,
  isSpeechReady,
  speechCanBeSetUp,
  systemLocaleInstalled,
  systemSpeechStatus,
  type SpeechAvailabilityInput,
  type SpeechModelReading,
} from '@/utils/speechAvailability';

const MODEL_IDS: SpeechModelId[] = ['tiny', 'base', 'small'];

function readings(overrides: Partial<Record<SpeechModelId, Partial<SpeechModelReading>>> = {}) {
  return Object.fromEntries(
    MODEL_IDS.map((id) => [
      id,
      { supported: true, deviceOk: true, installed: false, ...overrides[id] },
    ])
  ) as Record<SpeechModelId, SpeechModelReading>;
}

function input(overrides: Partial<SpeechAvailabilityInput> = {}): SpeechAvailabilityInput {
  return {
    platform: { OS: 'android', Version: 34 },
    choice: 'auto',
    preferredModel: 'auto',
    system: { serviceAvailable: true, onDevice: true, languageInstalled: true },
    browserHasSpeech: false,
    models: readings(),
    ...overrides,
  };
}

const BASE_INSTALLED = readings({ base: { installed: true } });

describe('deriveSpeechAvailability on Android', () => {
  it('is ready with the system recognizer when it works on device', () => {
    expect(deriveSpeechAvailability(input())).toEqual({
      readiness: 'ready',
      provider: 'system',
      model: null,
      reason: null,
    });
  });

  it('asks for the base model download when the system service is missing', () => {
    const result = deriveSpeechAvailability(
      input({
        system: { serviceAvailable: false, onDevice: true, languageInstalled: true },
        models: readings(),
      })
    );

    expect(result).toEqual({
      readiness: 'needsDownload',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('is ready with the installed base model when the system service is missing', () => {
    const result = deriveSpeechAvailability(
      input({
        system: { serviceAvailable: false, onDevice: true, languageInstalled: true },
        models: BASE_INSTALLED,
      })
    );

    expect(result).toEqual({ readiness: 'ready', provider: 'local', model: 'base', reason: null });
  });

  it('reports the system recognizer as not on device on Android 12 and is unavailable when forced to system', () => {
    const result = deriveSpeechAvailability(
      input({ platform: { OS: 'android', Version: 31 }, choice: 'system' })
    );

    expect(result).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'systemNotOnDevice',
    });
  });

  it('uses the installed local model on Android 12 when the choice is auto', () => {
    const result = deriveSpeechAvailability(
      input({ platform: { OS: 'android', Version: 31 }, models: BASE_INSTALLED })
    );

    expect(result).toEqual({ readiness: 'ready', provider: 'local', model: 'base', reason: null });
  });

  it('prefers an installed local model over a missing system language pack', () => {
    const result = deriveSpeechAvailability(
      input({
        system: { serviceAvailable: true, onDevice: true, languageInstalled: false },
        models: BASE_INSTALLED,
      })
    );

    expect(result).toEqual({ readiness: 'ready', provider: 'local', model: 'base', reason: null });
  });

  it('needs the system language when no local model can run', () => {
    const result = deriveSpeechAvailability(
      input({
        system: { serviceAvailable: true, onDevice: true, languageInstalled: false },
        models: readings({
          tiny: { supported: false },
          base: { supported: false },
          small: { supported: false },
        }),
      })
    );

    expect(result).toEqual({
      readiness: 'needsSystemLanguage',
      provider: 'system',
      model: null,
      reason: null,
    });
  });

  it('treats an unknown system language state as ready', () => {
    const result = deriveSpeechAvailability(
      input({ system: { serviceAvailable: true, onDevice: true, languageInstalled: null } })
    );

    expect(result.readiness).toBe('ready');
    expect(result.provider).toBe('system');
  });

  it('treats a system probe that has not been read yet as a ready system recognizer', () => {
    const result = deriveSpeechAvailability(input({ system: null }));

    expect(result).toEqual({ readiness: 'ready', provider: 'system', model: null, reason: null });
  });

  it('reports no service as the reason when nothing can run on Android 14', () => {
    const result = deriveSpeechAvailability(
      input({
        system: { serviceAvailable: false, onDevice: true, languageInstalled: true },
        models: readings({
          tiny: { deviceOk: false },
          base: { deviceOk: false },
          small: { deviceOk: false },
        }),
      })
    );

    expect(result).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'localUnsupported',
    });
  });

  it('reports the local reason when the recognizer is offline-only and no model fits', () => {
    const result = deriveSpeechAvailability(
      input({
        system: { serviceAvailable: true, onDevice: false, languageInstalled: true },
        models: readings({
          tiny: { deviceOk: false },
          base: { deviceOk: false },
          small: { deviceOk: false },
        }),
      })
    );

    expect(result).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'localUnsupported',
    });
  });

  it('ignores installed local models when the choice is system', () => {
    const result = deriveSpeechAvailability(
      input({
        choice: 'system',
        system: { serviceAvailable: false, onDevice: true, languageInstalled: true },
        models: BASE_INSTALLED,
      })
    );

    expect(result).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'systemNoService',
    });
  });

  it('ignores a working system recognizer when the choice is local and no model is installed', () => {
    const result = deriveSpeechAvailability(input({ choice: 'local' }));

    expect(result).toEqual({
      readiness: 'needsDownload',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('is ready with the local model when the choice is local and a model is installed', () => {
    const result = deriveSpeechAvailability(input({ choice: 'local', models: BASE_INSTALLED }));

    expect(result).toEqual({ readiness: 'ready', provider: 'local', model: 'base', reason: null });
  });

  it('reports the local model as unavailable when the choice is local and nothing runs', () => {
    const result = deriveSpeechAvailability(
      input({
        choice: 'local',
        models: readings({
          tiny: { supported: false },
          base: { supported: false },
          small: { supported: false },
        }),
      })
    );

    expect(result).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'localUnsupported',
    });
  });

  it('uses the preferred small model when it and base are both installed', () => {
    const result = deriveSpeechAvailability(
      input({
        choice: 'local',
        preferredModel: 'small',
        models: readings({ base: { installed: true }, small: { installed: true } }),
      })
    );

    expect(result.model).toBe('small');
  });

  it('falls back to the installed base model when the preferred small model is missing', () => {
    const result = deriveSpeechAvailability(
      input({ choice: 'local', preferredModel: 'small', models: BASE_INSTALLED })
    );

    expect(result).toEqual({ readiness: 'ready', provider: 'local', model: 'base', reason: null });
  });

  it('downloads base when the preferred tiny model cannot run on this device', () => {
    const result = deriveSpeechAvailability(
      input({
        choice: 'local',
        preferredModel: 'tiny',
        models: readings({ tiny: { deviceOk: false } }),
      })
    );

    expect(result).toEqual({
      readiness: 'needsDownload',
      provider: 'local',
      model: 'base',
      reason: null,
    });
  });

  it('never uses an installed model that the device cannot run or the store does not support', () => {
    const result = deriveSpeechAvailability(
      input({
        choice: 'local',
        models: readings({
          base: { installed: true, deviceOk: false },
          tiny: { installed: true, supported: false },
          small: { installed: true, deviceOk: false },
        }),
      })
    );

    expect(result).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'localUnsupported',
    });
  });
});

describe('deriveSpeechAvailability on iOS, web and other platforms', () => {
  it('is ready with the system recognizer on iOS when the service works', () => {
    const result = deriveSpeechAvailability(input({ platform: { OS: 'ios', Version: '18.0' } }));

    expect(result).toEqual({ readiness: 'ready', provider: 'system', model: null, reason: null });
  });

  it('is unavailable on iOS without the service and without a downloadable model', () => {
    const result = deriveSpeechAvailability(
      input({
        platform: { OS: 'ios', Version: '18.0' },
        system: { serviceAvailable: false, onDevice: true, languageInstalled: null },
        models: readings({
          tiny: { supported: false },
          base: { supported: false },
          small: { supported: false },
        }),
      })
    );

    expect(result.readiness).toBe('unavailable');
    expect(result.reason).toBe('localUnsupported');
  });

  it('is ready with the browser on web when the browser has speech recognition', () => {
    const result = deriveSpeechAvailability(
      input({ platform: { OS: 'web', Version: '1' }, browserHasSpeech: true })
    );

    expect(result).toEqual({ readiness: 'ready', provider: 'browser', model: null, reason: null });
  });

  it('is unavailable on web without browser speech even when models say they are supported', () => {
    const result = deriveSpeechAvailability(
      input({
        platform: { OS: 'web', Version: '1' },
        browserHasSpeech: false,
        models: BASE_INSTALLED,
      })
    );

    expect(result).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'platform',
    });
  });

  it('is unavailable with reason platform on an unknown OS', () => {
    const result = deriveSpeechAvailability(
      input({ platform: { OS: 'windows', Version: '11' }, models: BASE_INSTALLED })
    );

    expect(result).toEqual({
      readiness: 'unavailable',
      provider: null,
      model: null,
      reason: 'platform',
    });
  });
});

describe('systemSpeechStatus', () => {
  it('reports the system recognizer as ready on iOS when the language is unknown', () => {
    expect(
      systemSpeechStatus(
        input({
          platform: { OS: 'ios', Version: '18.0' },
          system: { serviceAvailable: true, onDevice: true, languageInstalled: null },
        })
      )
    ).toEqual({ kind: 'ready', provider: 'system' });
  });

  it('reports the recognizer as not on device when it cannot run offline', () => {
    expect(
      systemSpeechStatus(
        input({ system: { serviceAvailable: true, onDevice: false, languageInstalled: true } })
      )
    ).toEqual({ kind: 'unavailable', reason: 'systemNotOnDevice' });
  });
});

describe('installedSpeechModel', () => {
  it('returns null when no model is installed', () => {
    expect(installedSpeechModel({ models: readings(), preferredModel: 'auto' })).toBeNull();
  });

  it('prefers base over small and tiny in automatic order', () => {
    expect(
      installedSpeechModel({
        models: readings({
          tiny: { installed: true },
          base: { installed: true },
          small: { installed: true },
        }),
        preferredModel: 'auto',
      })
    ).toBe('base');
  });
});

describe('speech readiness helpers', () => {
  const availability = (
    readiness: 'ready' | 'needsDownload' | 'needsSystemLanguage' | 'unavailable'
  ) => ({
    readiness,
    provider: null,
    model: null,
    reason: null,
  });

  it('counts only ready as ready', () => {
    expect(isSpeechReady(availability('ready'))).toBe(true);
    expect(isSpeechReady(availability('needsDownload'))).toBe(false);
    expect(isSpeechReady(availability('needsSystemLanguage'))).toBe(false);
    expect(isSpeechReady(availability('unavailable'))).toBe(false);
  });

  it('allows setup for every readiness except unavailable', () => {
    expect(speechCanBeSetUp(availability('ready'))).toBe(true);
    expect(speechCanBeSetUp(availability('needsDownload'))).toBe(true);
    expect(speechCanBeSetUp(availability('needsSystemLanguage'))).toBe(true);
    expect(speechCanBeSetUp(availability('unavailable'))).toBe(false);
  });
});

describe('systemLocaleInstalled', () => {
  it('returns null when the device lists no locales', () => {
    expect(systemLocaleInstalled([], 'pt')).toBeNull();
  });

  it('matches a regional locale by its language subtag', () => {
    expect(systemLocaleInstalled(['en-US', 'pt-BR'], 'pt')).toBe(true);
  });

  it('matches the same regional locale', () => {
    expect(systemLocaleInstalled(['en-US', 'pt-BR'], 'pt-BR')).toBe(true);
  });

  it('reports a missing language as not installed', () => {
    expect(systemLocaleInstalled(['en-US', 'pt-BR'], 'de')).toBe(false);
  });

  it('matches an underscore locale form by its language subtag', () => {
    expect(systemLocaleInstalled(['en_US'], 'en')).toBe(true);
  });
});
