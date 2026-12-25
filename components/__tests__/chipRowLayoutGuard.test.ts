import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import * as ts from 'typescript';

const root = join(__dirname, '..', '..');
const CHIP_TAGS = new Set(['Chip', 'TabChip']);

const WRAPPING_ON_PURPOSE: Record<string, string> = {
  'components/WeekdayChoiceChips.tsx': 'all seven days stay in view',
  'components/cycle/CycleDaySheet.tsx:PAIN_VALUES': 'both ends of the 0-10 scale stay in view',
  'components/whatsNew/WhatsNewPhrases.tsx': 'speech bubbles laid out around Loggy',
};

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = relative(root, full).replace(/\\/g, '/');
    if (name === '__tests__' || rel === 'app/app/test' || rel === 'components/website') {
      continue;
    }

    if (statSync(full).isDirectory()) {
      sourceFiles(full, out);
    } else if (name.endsWith('.tsx')) {
      out.push(full);
    }
  }

  return out;
}

function attribute(element: ts.JsxOpeningLikeElement, name: string) {
  return element.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name
  );
}

function wraps(element: ts.JsxOpeningElement) {
  const styled = ['className', 'style', 'contentContainerStyle']
    .map((name) => attribute(element, name)?.getText() ?? '')
    .join(' ');

  return /\bflex-wrap\b|flexWrap:\s*'wrap'/.test(styled);
}

function isPickOneChip(element: ts.JsxOpeningLikeElement) {
  if (!CHIP_TAGS.has(element.tagName.getText())) {
    return false;
  }

  const role = attribute(element, 'role')?.initializer;

  return !role || (ts.isStringLiteral(role) && role.text === 'radio');
}

function wrappingPickOneRows(file: string, source: string): string[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const rows: string[] = [];

  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) &&
      isPickOneChip(ts.isJsxElement(node) ? node.openingElement : node)
    ) {
      let child: ts.Node = node;
      while (child.parent) {
        const { parent } = child;
        if (ts.isJsxElement(parent)) {
          if (parent.openingElement.tagName.getText() === 'ChipScroller') {
            break;
          }

          if (wraps(parent.openingElement)) {
            const list = /(\w+)\.map\(/.exec(child.getText())?.[1];
            rows.push(list ? `${file}:${list}` : file);
            break;
          }
        }

        child = parent;
      }
    }

    node.forEachChild(visit);
  };
  visit(sf);

  return rows;
}

const scanned = ['app', 'components']
  .flatMap((dir) => sourceFiles(join(root, dir)))
  .flatMap((path) =>
    wrappingPickOneRows(relative(root, path).replace(/\\/g, '/'), readFileSync(path, 'utf8'))
  );

const allowed = (row: string) =>
  row in WRAPPING_ON_PURPOSE || row.split(':')[0] in WRAPPING_ON_PURPOSE;

describe('pick-one chip rows stay on one line', () => {
  it('has no wrapping row of pick-one chips outside the listed exceptions', () => {
    expect(scanned.filter((row) => !allowed(row))).toEqual([]);
  });

  it('still needs every listed exception', () => {
    const unused = Object.keys(WRAPPING_ON_PURPOSE).filter(
      (key) => !scanned.some((row) => row === key || row.split(':')[0] === key)
    );

    expect(unused).toEqual([]);
  });

  it('tells a pick-one row from a pick-several one', () => {
    const row = (role: string, wrapper: string) =>
      `const Row = () => <${wrapper} className="flex-row flex-wrap">{items.map((item) => <Chip ${role} />)}</${wrapper}>;`;

    expect(wrappingPickOneRows('x.tsx', row('', 'View'))).toEqual(['x.tsx:items']);
    expect(wrappingPickOneRows('x.tsx', row('role="radio"', 'View'))).toEqual(['x.tsx:items']);
    expect(wrappingPickOneRows('x.tsx', row('role="checkbox"', 'View'))).toEqual([]);
    expect(wrappingPickOneRows('x.tsx', row('', 'ChipScroller'))).toEqual([]);
    expect(
      wrappingPickOneRows('x.tsx', row('role="radio"', 'View').replace('<Chip ', '<TabChip '))
    ).toEqual(['x.tsx:items']);
  });
});
