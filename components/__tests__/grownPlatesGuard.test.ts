import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import * as ts from 'typescript';

const root = join(__dirname, '..', '..');
const GROWS_BY_STYLE = /\bflexGrow\b|\bflex:\s*[1-9]/;
const GROWS_BY_CLASS = /(^|[\s"'`{])(flex-1|flex-auto|grow|flex-\[\d)/;

const RENDERED = 'its own box is checked in flexRules.dom.test.tsx';

// A plate that grows stretches its box over the screen on phones unless that box is laid out by
// strict rules (`FlexRules`). How many growing plates each file has, and what keeps them safe.
const GROWN_PLATES: Record<string, [number, string]> = {
  'components/BottomPopUp.tsx': [1, 'a sheet bounded by its parent, whose body fills it'],
  'components/StatStrip.tsx': [1, RENDERED],
  'components/cards/SkinCard.tsx': [1, RENDERED],
  'components/charts/ActivityHeatmapStrip.tsx': [1, RENDERED],
  'components/skin/PlatedStatTile.tsx': [1, "the box is the caller's row, where it shares width"],
  'components/skin/SkinBox.tsx': [2, RENDERED],
  'components/theme/SkinButton.tsx': [1, RENDERED],
};

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (['__tests__', 'node_modules'].includes(name)) {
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

function grownPlates(file: string, source: string): number {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const constants = new Map<string, string>();
  let count = 0;

  const textWithConstants = (node: ts.Node): string => {
    const own = node.getText(sf);
    const used: string[] = [];
    const collect = (child: ts.Node) => {
      if (ts.isIdentifier(child)) {
        used.push(constants.get(child.text) ?? '');
      }

      ts.forEachChild(child, collect);
    };
    collect(node);

    return [own, ...used].join(' ');
  };

  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      constants.set(node.name.text, node.initializer.getText(sf));
    }

    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText(sf) === 'SkinSurface'
    ) {
      const grows = node.attributes.properties.some((attr) => {
        if (!ts.isJsxAttribute(attr) || !attr.initializer) {
          return false;
        }

        const name = attr.name.getText(sf);

        return (
          (name === 'style' && GROWS_BY_STYLE.test(textWithConstants(attr.initializer))) ||
          (name === 'className' && GROWS_BY_CLASS.test(textWithConstants(attr.initializer)))
        );
      });
      count += grows ? 1 : 0;
    }

    ts.forEachChild(node, visit);
  };
  visit(sf);

  return count;
}

describe('growing plates do not stretch over the screen on phones', () => {
  it('every growing plate is one whose box is known to be safe', () => {
    const found = ['app', 'components']
      .flatMap((dir) => sourceFiles(join(root, dir)))
      .map((file) => [
        relative(root, file).replace(/\\/g, '/'),
        grownPlates(file, readFileSync(file, 'utf8')),
      ])
      .filter(([, count]) => count !== 0);

    expect(Object.fromEntries(found)).toEqual(
      Object.fromEntries(Object.entries(GROWN_PLATES).map(([file, [count]]) => [file, count]))
    );
  });

  it('recognises growth written inline, through a constant or as a class', () => {
    expect(grownPlates('a.tsx', '<SkinSurface style={{ flexGrow: 1 }} />')).toBe(1);
    expect(
      grownPlates('b.tsx', 'const size = fill ? { flex: 1 } : {}; <SkinSurface style={size} />')
    ).toBe(1);
    expect(grownPlates('c.tsx', '<SkinSurface className="min-w-0 flex-1" />')).toBe(1);
    expect(grownPlates('d.tsx', '<SkinSurface style={{ flexShrink: 1 }} />')).toBe(0);
  });
});
