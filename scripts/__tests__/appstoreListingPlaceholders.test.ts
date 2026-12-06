import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const AUDIT = path.join(ROOT, '.agents/skills/app-store-compliance/scripts/metadata-audit.py');
const PLAY = path.join(ROOT, 'android/play/metadata');
const LISTING_EXTRA = path.join(ROOT, 'ios/appstore/listing-extra.json');

function placeholderTerms(): string[] {
  const block = /^PLACEHOLDER = \[([\s\S]*?)\]/m.exec(readFileSync(AUDIT, 'utf8'));

  return block ? [...block[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]) : [];
}

function listingTexts(): Record<string, string> {
  const texts: Record<string, string> = {};

  for (const locale of readdirSync(PLAY)) {
    for (const file of ['title.txt', 'short_description.txt', 'full_description.txt']) {
      texts[`play ${locale} ${file}`] = readFileSync(path.join(PLAY, locale, file), 'utf8');
    }
  }

  const extra = JSON.parse(readFileSync(LISTING_EXTRA, 'utf8')) as Record<
    string,
    Record<string, string>
  >;

  for (const [locale, fields] of Object.entries(extra)) {
    for (const [field, value] of Object.entries(fields)) {
      texts[`listing-extra ${locale} ${field}`] = value;
    }
  }

  return texts;
}

describe('store listing text and the App Review metadata audit', () => {
  it('reads the placeholder words from the vendored audit', () => {
    expect(placeholderTerms()).toEqual(expect.arrayContaining(['todo', 'placeholder']));
  });

  it('never contains a word the audit reads as placeholder text', () => {
    const terms = placeholderTerms();
    const hits = Object.entries(listingTexts()).flatMap(([name, text]) =>
      terms.filter((term) => text.toLowerCase().includes(term)).map((term) => `${name}: ${term}`)
    );

    expect(hits).toEqual([]);
  });
});
