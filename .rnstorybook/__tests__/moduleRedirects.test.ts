import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import ts from 'typescript';

import { SettingsService as PreviewSettingsService } from '../fixtures/settingsService';

const ROOT = resolve(__dirname, '../..');
const FIXTURES = join(ROOT, '.rnstorybook/fixtures');

const { previewModules, fixtures } = require('../moduleRedirects.js') as {
  previewModules: Record<string, string>;
  fixtures: Record<string, string>;
};

const ALLOWED_OMISSIONS: Record<string, Record<string, string>> = {
  'database/preMigrationBackup.web.ts': {
    AsyncStorage:
      'Re-exported by the real web module, but no reachable code imports it from database/preMigrationBackup; the catalogue never reads it.',
  },
  'services/cycleExport.ts': {
    buildSummaryCopy:
      'Only services/cycleExport.ts itself and services/__tests__/cycleExport.test.ts call it; no catalogue code reaches it.',
  },
};

function namedValueExportsOf(file: string): Set<string> {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true
  );
  const names = new Set<string>();
  const flags = (node: ts.Node) => ts.getCombinedModifierFlags(node as ts.Declaration);
  const isExported = (node: ts.Node) =>
    (flags(node) & ts.ModifierFlags.Export) !== 0 && (flags(node) & ts.ModifierFlags.Default) === 0;

  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement)) {
      if (
        !statement.isTypeOnly &&
        statement.exportClause &&
        ts.isNamedExports(statement.exportClause)
      ) {
        for (const element of statement.exportClause.elements) {
          if (!element.isTypeOnly) {
            names.add(element.name.text);
          }
        }
      }
      continue;
    }

    if (!isExported(statement)) {
      continue;
    }

    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          names.add(declaration.name.text);
        }
      }
    } else if (
      (ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isEnumDeclaration(statement)) &&
      statement.name
    ) {
      names.add(statement.name.text);
    }
  }

  return names;
}

function publicStaticMethodsOf(file: string, className: string): string[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true
  );
  const methods: string[] = [];

  for (const statement of source.statements) {
    if (!ts.isClassDeclaration(statement) || statement.name?.text !== className) {
      continue;
    }

    for (const member of statement.members) {
      if (!ts.isMethodDeclaration(member) || !ts.isIdentifier(member.name)) {
        continue;
      }

      const flags = ts.getCombinedModifierFlags(member);
      const isStatic = (flags & ts.ModifierFlags.Static) !== 0;
      const isPrivate = (flags & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) !== 0;
      if (isStatic && !isPrivate) {
        methods.push(member.name.text);
      }
    }
  }

  return methods;
}

describe('storybook module redirects', () => {
  it.each(Object.entries(fixtures))('real module %s exists', (real) => {
    const file = join(ROOT, real);
    expect(existsSync(file) && statSync(file).isFile()).toBe(true);
  });

  it.each([
    ...Object.entries(previewModules).map(([name, target]) => [name, target] as const),
    ...Object.entries(fixtures).map(([real, target]) => [real, target] as const),
  ])('%s points at an existing fixture', (_key, target) => {
    expect(existsSync(join(FIXTURES, target))).toBe(true);
  });

  it.each(Object.entries(fixtures))(
    '%s is faked by a module that exports every value the real one does',
    (real, target) => {
      const realExports = namedValueExportsOf(join(ROOT, real));
      const fakeExports = namedValueExportsOf(join(FIXTURES, target));
      const allowed = ALLOWED_OMISSIONS[real] ?? {};
      const missing = [...realExports].filter(
        (name) => !fakeExports.has(name) && !(name in allowed)
      );

      expect({ fake: target, missing }).toEqual({ fake: target, missing: [] });
    }
  );
});

describe('SettingsService preview fixture', () => {
  const publicMethods = publicStaticMethodsOf(
    join(ROOT, 'database/services/SettingsService.ts'),
    'SettingsService'
  );

  it('finds the real SettingsService public static methods', () => {
    expect(publicMethods.length).toBeGreaterThan(20);
  });

  it.each(publicMethods)('supports SettingsService.%s', (methodName) => {
    const member = (PreviewSettingsService as Record<string, unknown>)[methodName];
    expect(typeof member).toBe('function');
  });

  it('throws loudly on unknown methods and unknown setting getters/setters', () => {
    const service = PreviewSettingsService as Record<string, unknown>;
    expect(() => service.nonExistentAction).toThrow(/Unknown SettingsService\.nonExistentAction/);
    expect(() => service.getDoesNotExist).toThrow(/Unknown SettingsService\.getDoesNotExist/);
    expect(() => service.setDoesNotExist).toThrow(/Unknown SettingsService\.setDoesNotExist/);
  });
});
