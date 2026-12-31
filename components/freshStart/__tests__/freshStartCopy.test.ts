import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { isValidStruckLine } from '@/utils/freshStart/struckText';

const localesDir = join(__dirname, '..', '..', '..', 'lang', 'locales');
const locales = readdirSync(localesDir).filter((name) => !name.endsWith('.json'));

const STRUCK_KEYS = [
  ['card', 'title'],
  ['joined', 'rest'],
  ['joined', 'behind'],
  ['joined', 'lastDay'],
  ['sheet', 'title'],
] as const;

describe('fresh start struck lines', () => {
  it('covers eleven locales', () => {
    expect(locales.filter((name) => name !== 'untranslated')).toHaveLength(11);
  });

  it.each(locales.filter((name) => name !== 'untranslated'))(
    '%s keeps every line struck',
    (locale) => {
      const copy = JSON.parse(readFileSync(join(localesDir, locale, 'freshStart.json'), 'utf8'));

      for (const [group, key] of STRUCK_KEYS) {
        expect(isValidStruckLine(copy.freshStart[group][key])).toBe(true);
      }
    }
  );
});
