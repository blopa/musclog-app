type LangModule = typeof import('@/lang/lang');
type I18n = LangModule['default'];

const LOCALE_FILES = ['de-de/common.json', 'ru-ru/common.json'] as const;
const DATA_FILES = [
  'data/exercisesDeDe.json',
  'data/workoutTemplatesDeDe.json',
  'data/foundationFoodsDeDe.json',
  'data/exercisesRuRu.json',
  'data/workoutTemplatesRuRu.json',
  'data/foundationFoodsRuRu.json',
] as const;

let loadedFiles: string[];

function registerCountingMocks() {
  for (const file of LOCALE_FILES) {
    jest.doMock(`@/lang/locales/${file}`, () => {
      loadedFiles.push(`lang/locales/${file}`);
      return jest.requireActual(`@/lang/locales/${file}`);
    });
  }
  for (const file of DATA_FILES) {
    jest.doMock(`@/${file}`, () => {
      loadedFiles.push(file);
      return jest.requireActual(`@/${file}`);
    });
  }
}

function unregisterMocks() {
  for (const file of LOCALE_FILES) {
    jest.dontMock(`@/lang/locales/${file}`);
  }
  for (const file of DATA_FILES) {
    jest.dontMock(`@/${file}`);
  }
}

function loadLang(): LangModule {
  return jest.requireActual<LangModule>('@/lang/lang');
}

beforeEach(() => {
  jest.resetModules();
  loadedFiles = [];
});

afterEach(() => {
  unregisterMocks();
});

describe('lang lazy loading with mocked locale files', () => {
  beforeEach(() => {
    registerCountingMocks();
  });

  it('loads no locale or data file when the app starts in en-US', () => {
    jest.isolateModules(() => {
      loadLang();
    });

    expect(loadedFiles).toEqual([]);
  });

  it('lists all ten languages without loading any of them', () => {
    let languages: LangModule['AVAILABLE_LANGUAGES'] = [];
    jest.isolateModules(() => {
      languages = loadLang().AVAILABLE_LANGUAGES;
    });

    expect(languages).toEqual([
      'de-DE',
      'en-US',
      'es-ES',
      'fr-FR',
      'it-IT',
      'nl-NL',
      'pl-PL',
      'pt-BR',
      'ru-RU',
      'tr-TR',
    ]);
    expect(loadedFiles).toEqual([]);
  });

  it('loads only the German locale file when a German key is translated', () => {
    let i18n: I18n | undefined;
    jest.isolateModules(() => {
      i18n = loadLang().default;
    });

    expect(i18n?.t('common.cancel', { lng: 'de-DE' })).toBe('Abbrechen');

    expect(loadedFiles).toContain('lang/locales/de-de/common.json');
    expect(loadedFiles).not.toContain('lang/locales/ru-ru/common.json');
  });

  it('does not load the Russian locale file when only German is read', async () => {
    let i18n: I18n | undefined;
    jest.isolateModules(() => {
      i18n = loadLang().default;
    });

    await i18n?.changeLanguage('de-DE');
    expect(i18n?.t('common.cancel')).toBe('Abbrechen');

    expect(loadedFiles).toContain('lang/locales/de-de/common.json');
    expect(loadedFiles).not.toContain('lang/locales/ru-ru/common.json');
  });

  it('loads the German data tables only when the German entry is read', () => {
    let lang: LangModule | undefined;
    jest.isolateModules(() => {
      lang = loadLang();
    });

    expect(loadedFiles).toEqual([]);

    expect(Object.keys(lang?.EXERCISES_JSON ?? {})).toContain('de-DE');
    expect(loadedFiles).toEqual([]);

    void lang?.EXERCISES_JSON['de-DE'];
    void lang?.WORKOUT_TEMPLATE_COPIES_BY_LOCALE['de-DE'];
    void lang?.FOUNDATION_FOOD_COPIES_BY_LOCALE['de-DE'];

    expect(loadedFiles).toEqual(
      expect.arrayContaining([
        'data/exercisesDeDe.json',
        'data/workoutTemplatesDeDe.json',
        'data/foundationFoodsDeDe.json',
      ])
    );
    expect(loadedFiles).not.toContain('data/exercisesRuRu.json');
    expect(loadedFiles).not.toContain('data/workoutTemplatesRuRu.json');
    expect(loadedFiles).not.toContain('data/foundationFoodsRuRu.json');
  });
});

describe('lang with real locale files', () => {
  beforeEach(() => {
    unregisterMocks();
  });

  it('resolves a real German string', () => {
    let i18n: I18n | undefined;
    jest.isolateModules(() => {
      i18n = loadLang().default;
    });

    expect(i18n?.t('common.cancel', { lng: 'de-DE' })).toBe('Abbrechen');
    expect(i18n?.t('common.cancel', { lng: 'en-US' })).toBe('Cancel');
  });

  it('falls back to English when a German key is missing', () => {
    let i18n: I18n | undefined;
    jest.isolateModules(() => {
      i18n = loadLang().default;
    });

    i18n?.addResource('en-US', 'translation', 'lazyTest.onlyEnglish', 'English only');

    expect(i18n?.t('lazyTest.onlyEnglish', { lng: 'de-DE' })).toBe('English only');
  });
});

describe('language list at boot', () => {
  it('the web boot list is the same as the languages lang.ts offers', () => {
    jest.isolateModules(() => {
      const { LANGUAGE_TAGS } = jest.requireActual<typeof import('@/lang/languagePacks.web')>(
        '@/lang/languagePacks.web'
      );
      const { AVAILABLE_LANGUAGES } = jest.requireActual<LangModule>('@/lang/lang');

      expect([...LANGUAGE_TAGS].sort()).toEqual([...AVAILABLE_LANGUAGES].sort());
    });
  });

  it('the native boot list is the same as the languages lang.ts offers', () => {
    jest.isolateModules(() => {
      const { LANGUAGE_TAGS } =
        jest.requireActual<typeof import('@/lang/languagePacks')>('@/lang/languagePacks');
      const { AVAILABLE_LANGUAGES } = jest.requireActual<LangModule>('@/lang/lang');

      expect([...LANGUAGE_TAGS].sort()).toEqual([...AVAILABLE_LANGUAGES].sort());
    });
  });
});
