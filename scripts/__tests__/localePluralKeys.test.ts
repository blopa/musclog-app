import fs from 'node:fs';
import path from 'node:path';

import i18next from 'i18next';

const LOCALES_DIR = path.join(__dirname, '..', '..', 'lang', 'locales');

function localeFiles(): string[] {
  return fs
    .readdirSync(LOCALES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .flatMap((locale) =>
      fs
        .readdirSync(path.join(LOCALES_DIR, locale))
        .filter((file) => file.endsWith('.json'))
        .map((file) => path.join(LOCALES_DIR, locale, file))
    );
}

function keyPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [];
  }

  return Object.entries(value).flatMap(([key, child]) => [
    prefix + key,
    ...keyPaths(child, `${prefix}${key}.`),
  ]);
}

function loadCycle(locale: string, language: string) {
  const content = fs.readFileSync(path.join(LOCALES_DIR, locale, 'cycle.json'), 'utf8');
  const instance = i18next.createInstance();
  void instance.init({
    lng: language,
    resources: { [language]: { translation: JSON.parse(content) } },
    interpolation: { escapeValue: false },
  });

  return instance;
}

describe('plural keys in the locale files', () => {
  it('never use the legacy _plural suffix, which i18next does not resolve', () => {
    const offenders = localeFiles().flatMap((file) =>
      keyPaths(JSON.parse(fs.readFileSync(file, 'utf8')))
        .filter((key) => key.endsWith('_plural'))
        .map((key) => `${path.relative(LOCALES_DIR, file)}: ${key}`)
    );

    expect(offenders).toEqual([]);
  });

  it('read as a plural in English when the count is more than one', () => {
    const i18n = loadCycle('en-us', 'en');

    expect(i18n.t('cycle.history.days', { count: 1, days: '1' })).toBe('1 day');
    expect(i18n.t('cycle.history.days', { count: 4, days: '4' })).toBe('4 days');
    expect(
      i18n.t('cycle.prediction.basis', {
        count: 3,
        cycles: '3',
        median: 28,
        low: 28,
        high: 28,
      })
    ).toBe('Based on your last 3 cycles · median 28 days · range 28–28');
    expect(i18n.t('cycle.summary.overviewPeriods', { count: 4, n: '4' })).toBe('4 periods logged');
  });

  it('pick the Russian and Polish forms their counts need', () => {
    const ru = loadCycle('ru-ru', 'ru');
    const pl = loadCycle('pl-pl', 'pl');

    expect(ru.t('cycle.confidence.low', { count: 1 })).toBe('Оценка на основе 1 цикла');
    expect(ru.t('cycle.confidence.low', { count: 5 })).toBe('Оценка на основе 5 циклов');
    expect(pl.t('cycle.late.title', { count: 1 })).toBe('O 1 dzień później niż zwykły zakres');
    expect(pl.t('cycle.late.title', { count: 3 })).toBe('O 3 dni później niż zwykły zakres');
  });
});
