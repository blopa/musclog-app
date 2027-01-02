import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import * as ts from 'typescript';

const root = join(__dirname, '..', '..');
const TOUCHABLES = new Set([
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'SkinPressable',
]);

const CONTAINS_A_BUTTON = new Set([
  'components/cards/FoodSearchItemCard.tsx',
  'components/cards/NoteCard.tsx',
  'components/cards/NoteRow.tsx',
  'node_modules/platework/src/components/InfoCard.tsx',
  'node_modules/platework/src/flat/FlatInfoCardSurface.tsx',
]);

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = relative(root, full).replace(/\\/g, '/');
    if (
      name === '__tests__' ||
      name === 'node_modules' ||
      rel === 'app/app/test' ||
      rel === 'app/(website)' ||
      rel === 'components/website'
    ) {
      continue;
    }

    if (statSync(full).isDirectory()) {
      sourceFiles(full, out);
    } else if (/\.tsx$/.test(name)) {
      out.push(full);
    }
  }

  return out;
}

function pressablesWithoutRole(file: string, source: string): number[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const lines: number[] = [];

  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      TOUCHABLES.has(node.tagName.getText(sf))
    ) {
      const attributes = new Map(
        node.attributes.properties
          .filter(ts.isJsxAttribute)
          .map((attr) => [attr.name.getText(sf), attr.initializer?.getText(sf) ?? ''])
      );
      const spreadsAccessibility = node.attributes.properties.some(
        (attr) => ts.isJsxSpreadAttribute(attr) && /accessibility/i.test(attr.getText(sf))
      );
      const announced =
        spreadsAccessibility ||
        attributes.has('accessibilityRole') ||
        attributes.has('role') ||
        attributes.get('accessible') === '{false}';

      if (attributes.has('onPress') && !announced) {
        lines.push(sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1);
      }
    }

    node.forEachChild(visit);
  };
  visit(sf);

  return lines;
}

describe('pressable roles', () => {
  it('every touchable with an onPress says what it is', () => {
    const offenders: string[] = [];
    for (const file of [
      ...sourceFiles(join(root, 'app')),
      ...sourceFiles(join(root, 'components')),
      ...sourceFiles(join(root, 'node_modules', 'platework', 'src')),
    ]) {
      const rel = relative(root, file).replace(/\\/g, '/');
      if (CONTAINS_A_BUTTON.has(rel)) {
        continue;
      }

      for (const line of pressablesWithoutRole(file, readFileSync(file, 'utf8'))) {
        offenders.push(`${rel}:${line}`);
      }
    }

    expect(offenders).toEqual([]);
  });

  it('flags a bare pressable and accepts a role or a hidden wrapper', () => {
    expect(pressablesWithoutRole('a.tsx', 'const a = <Pressable onPress={f} />;')).toEqual([1]);
    expect(
      pressablesWithoutRole(
        'a.tsx',
        'const a = <><Pressable accessibilityRole="tab" onPress={f} /><Pressable accessible={false} onPress={f} /></>;'
      )
    ).toEqual([]);
  });
});
