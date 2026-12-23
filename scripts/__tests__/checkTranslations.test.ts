import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The scanner is CommonJS because npm invokes it directly under Node.
const TranslationScanner = require('../check-translations');

let fixtureDir: string;

beforeEach(() => {
  fixtureDir = mkdtempSync(join(tmpdir(), 'musclog-translations-test-'));
});

afterEach(() => {
  rmSync(fixtureDir, { force: true, recursive: true });
});

function scan(source: string, existingKeys: string[]): Set<string> {
  const filePath = join(fixtureDir, 'fixture.tsx');
  writeFileSync(filePath, source);
  const scanner = new TranslationScanner();
  scanner.existingKeys = new Set(existingKeys);
  return scanner.extractKeysFromFile(filePath);
}

it('resolves useTranslation key prefixes within each component scope', () => {
  const keys = scan(
    `
      function Card() {
        const { i18n, t } = useTranslation(undefined, { keyPrefix: 'website.card' });
        return <h2>{t('title')}</h2>;
      }
      function Footer() {
        const { t: footerT } = useTranslation(undefined, { keyPrefix: 'website.footer' });
        return <span>{footerT('copyright')}</span>;
      }
    `,
    ['website.card.title', 'website.footer.copyright']
  );

  expect(keys).toEqual(new Set(['website.card.title', 'website.footer.copyright']));
});

it('ignores unrelated strings while retaining direct, dynamic, and configured translation keys', () => {
  const keys = scan(
    `
      function Screen({ kind }) {
        const { t } = useTranslation();
        const style = { boxShadow: '0 0 14px rgba(0,255,163,0.8)' };
        const variant = kind ? 'primary' : 'default';
        return <Thing title={t('profile.title')} label={t(\`profile.kind.\${kind}\`)} />;
      }
      const item = { titleKey: 'settings.title' };
    `,
    ['profile.title', 'profile.kind.one', 'settings.title']
  );

  expect(keys).toEqual(new Set(['profile.title', 'profile.kind', 'settings.title']));
});

it('treats i18next plural variants as satisfying and using their base key', () => {
  const scanner = new TranslationScanner();
  scanner.existingKeys = new Set(['items.count_one', 'items.count_other']);
  scanner.usedKeys = new Set(['items.count']);

  scanner.findMissingTranslations();

  expect(scanner.missingKeys.size).toBe(0);
  expect(scanner.usedKeys).toEqual(
    new Set(['items.count', 'items.count_one', 'items.count_other'])
  );
});

it('expands prefixes in insertion order, including dynamically discovered prefixes', () => {
  const scanner = new TranslationScanner();
  scanner.existingKeys = new Set([
    'root.child.deep',
    'root_child',
    'root.child',
    'root.child_extra',
    'dynamicSuffix',
    'dynamic',
    'unrelated',
  ]);
  scanner.usedKeys = new Set(['root', 'dynamic', 'missing']);
  scanner.dynamicPrefixes = new Set(['dynamic', 'root.child']);
  scanner.findMissingTranslations();
  expect([...scanner.usedKeys]).toEqual([
    'root',
    'dynamic',
    'missing',
    'root.child.deep',
    'root_child',
    'root.child',
    'root.child_extra',
    'dynamicSuffix',
  ]);
  expect([...scanner.missingKeys]).toEqual(['missing']);
});

it('treats an empty dynamic prefix as matching every existing key', () => {
  const scanner = new TranslationScanner();
  scanner.existingKeys = new Set(['first', 'second.child']);
  scanner.usedKeys = new Set(['']);
  scanner.dynamicPrefixes = new Set(['']);
  scanner.findMissingTranslations();
  expect([...scanner.usedKeys]).toEqual(['', 'first', 'second.child']);
  expect(scanner.missingKeys.size).toBe(0);
});

it('finds nested JSON keys, protects them from cleanup, and reports missing ones', () => {
  const filePath = join(fixtureDir, '2.13.1.json');
  writeFileSync(
    filePath,
    JSON.stringify({
      pages: [
        {
          blocks: [
            { titleKey: 'whatsNew.title', options: [{ labelKey: 'whatsNew.missing' }] },
            { items: [{ descriptionKey: 'whatsNew.description' }], id: 'ignored' },
          ],
        },
      ],
    })
  );
  const scanner = new TranslationScanner();
  scanner.existingKeys = new Set(['whatsNew.title', 'whatsNew.description']);
  scanner.usedKeys = scanner.extractKeysFromFile(filePath);
  expect(scanner.usedKeys).toEqual(
    new Set(['whatsNew.title', 'whatsNew.missing', 'whatsNew.description'])
  );
  scanner.findMissingTranslations();
  expect(scanner.missingKeys).toEqual(new Set(['whatsNew.missing']));
  expect(scanner.missingKeyLocations.get('whatsNew.missing')[0].file).toBe(filePath);
  expect(scanner.findFilesToScan()).toContain(join(__dirname, '../../data/whatsNew/2.15.2.json'));
});

it('reports malformed release JSON as a scan error', () => {
  const filePath = join(fixtureDir, '2.13.1.json');
  writeFileSync(filePath, '{bad');
  const scanner = new TranslationScanner();
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  expect(scanner.extractKeysFromFile(filePath)).toEqual(new Set());
  expect(scanner.scanErrors).toHaveLength(1);
  log.mockRestore();
});

it('extracts both branches of conditional t() calls, TFunction parameters, and database files', () => {
  const keys = scan(
    `
      function format(t: TFunction, flag: boolean) {
        return t(flag ? 'common.yes' : 'common.no');
      }
      const config = {
        clearLabel: 'goalsManagement.manageGoalData.targetDate.clear',
        unsetPlaceholder: 'goalsManagement.manageGoalData.targetDate.notSet',
      };
    `,
    []
  );

  expect(keys).toEqual(
    new Set([
      'common.yes',
      'common.no',
      'goalsManagement.manageGoalData.targetDate.clear',
      'goalsManagement.manageGoalData.targetDate.notSet',
    ])
  );

  const scanner = new TranslationScanner();
  expect(scanner.findFilesToScan()).toContain(
    join(__dirname, '../../database/services/WorkoutTemplateService.ts')
  );
});
