import { readdirSync, readFileSync } from 'fs';
import path from 'path';

import { CALCULATION_SOURCE_TOPICS } from '@/components/health/calculationSources';

const localesDir = path.join(__dirname, '../../../lang/locales');

describe('calculation sources', () => {
  const sources = CALCULATION_SOURCE_TOPICS.flatMap((topic) => topic.sources);

  it('links every source once, over https', () => {
    const urls = sources.map((source) => source.url);

    expect(urls.length).toBeGreaterThan(0);
    expect(new Set(urls).size).toBe(urls.length);
    urls.forEach((url) => expect(url).toMatch(/^https:\/\//));
  });

  it('names every topic in every language', () => {
    const locales = readdirSync(localesDir, { withFileTypes: true }).filter((entry) =>
      entry.isDirectory()
    );

    expect(locales).toHaveLength(10);
    locales.forEach(({ name: locale }) => {
      const { common } = JSON.parse(
        readFileSync(path.join(localesDir, locale, 'common.json'), 'utf8')
      );

      CALCULATION_SOURCE_TOPICS.forEach((topic) => {
        const name = topic.titleKey.replace('common.sources.topics.', '');
        expect(common.sources.topics[name]).toEqual(expect.any(String));
      });
    });
  });
});
