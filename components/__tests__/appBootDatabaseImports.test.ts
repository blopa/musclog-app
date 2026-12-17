import fs from 'fs';
import path from 'path';
import ts from 'typescript';

const ROOT = path.join(__dirname, '..', '..');
const BOOT_HOOKS_DIR = path.join(ROOT, 'hooks', 'boot');
const BOOT_FILES = [
  path.join(ROOT, 'components', 'AppBoot.tsx'),
  ...fs.readdirSync(BOOT_HOOKS_DIR).map((name) => path.join(BOOT_HOOKS_DIR, name)),
];
const ALLOWED_DATABASE_IMPORTS = new Set(['@/database/dbBootCoordinator', '@/database/dbReady']);

const collectModuleSpecifiers = (source: string): string[] => {
  const file = ts.createSourceFile(
    'boot.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const specifiers: string[] = [];

  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      specifiers.push(node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0 &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      specifiers.push(node.arguments[0].text);
    }

    ts.forEachChild(node, visit);
  };

  visit(file);
  return specifiers;
};

describe('AppBoot database imports', () => {
  const specifiers = BOOT_FILES.flatMap((file) =>
    collectModuleSpecifiers(fs.readFileSync(file, 'utf8'))
  );

  it('finds the boot files imports, so the scan below is not vacuous', () => {
    expect(specifiers).toContain('@/database/dbReady');
  });

  it('imports from @/database/ only dbBootCoordinator and dbReady', () => {
    const forbidden = specifiers.filter(
      (specifier) => specifier.startsWith('@/database/') && !ALLOWED_DATABASE_IMPORTS.has(specifier)
    );

    expect(forbidden).toEqual([]);
  });
});
