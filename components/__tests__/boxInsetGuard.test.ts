import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import * as ts from 'typescript';

const root = join(__dirname, '..', '..');
const PAGE_TAGS = new Set(['FullScreenModal', 'MasterLayout', 'ScreenLayout']);
const SHEET_TAGS = new Set(['BottomPopUp', 'CenteredModal']);
const BOX_TAGS = new Set([
  'GenericCard',
  'LegalLinksCard',
  'ListGroup',
  'PickerButton',
  'ToggleInput',
]);
const SPACING_PROPS = /^(className|containerStyle|contentContainerStyle|style)$/;
const PADDING_OR_MARGIN = /(padding|margin)(Horizontal)?\s*:|(^|[\s'"`{])[pm]x?-[1-9[]/;
const MARGIN = /margin(Horizontal)?\s*:|(^|[\s'"`{])mx?-[1-9[]/;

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

function edgeToEdgeBoxes(file: string): string[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const found: string[] = [];

  const spacing = (element: ts.JsxOpeningLikeElement) =>
    element.attributes.properties
      .filter((property) => ts.isJsxAttribute(property))
      .filter((property) => SPACING_PROPS.test(property.name.getText()))
      .map((property) => property.getText())
      .join(' ');

  const visit = (node: ts.Node, onPage: boolean, inset: boolean) => {
    const opening = ts.isJsxElement(node)
      ? node.openingElement
      : ts.isJsxSelfClosingElement(node)
        ? node
        : null;

    if (!opening) {
      ts.forEachChild(node, (child) => visit(child, onPage, inset));

      return;
    }

    const tag = opening.tagName.getText();
    if (PAGE_TAGS.has(tag)) {
      if (ts.isJsxElement(node)) {
        node.children.forEach((child) => visit(child, true, false));
      }

      return;
    }

    if (onPage && !inset && BOX_TAGS.has(tag) && !MARGIN.test(spacing(opening))) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      found.push(`${relative(root, file).replace(/\\/g, '/')}:${line + 1} <${tag}>`);
    }

    const insetBelow = inset || SHEET_TAGS.has(tag) || PADDING_OR_MARGIN.test(spacing(opening));
    ts.forEachChild(node, (child) => visit(child, onPage, insetBelow));
  };

  visit(source, false, false);

  return found;
}

describe('boxed controls on a page or full-screen modal', () => {
  it('keep a side inset', () => {
    const files = [join(root, 'app'), join(root, 'components')].flatMap((dir) => sourceFiles(dir));

    expect(files.flatMap(edgeToEdgeBoxes)).toEqual([]);
  });
});
