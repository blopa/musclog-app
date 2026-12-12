import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import * as ts from 'typescript';

const root = join(__dirname, '..', '..');
const CREATE_WORDS = new Set(['create', 'new', 'add']);
const CREATE_ICON =
  /^(Plus|PlusCircle|PlusSquare|ListPlus|CalendarPlus|FilePlus|FolderPlus|UserPlus|Create\w*|Add\w*)$/;

const ALLOWED_CREATE_ONLY_MENUS: Record<string, string> = {};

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

const wordsOf = (key: string) =>
  key
    .split(/[.\s_-]+/)
    .flatMap((part) => part.split(/(?=[A-Z])/))
    .map((word) => word.toLowerCase());

function propertyOf(object: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  for (const property of object.properties) {
    if (
      ts.isPropertyAssignment(property) &&
      ts.isIdentifier(property.name) &&
      property.name.text === name
    ) {
      return property.initializer;
    }
  }

  return undefined;
}

const isMenuItem = (object: ts.ObjectLiteralExpression) =>
  ['icon', 'title', 'onPress'].every((name) => propertyOf(object, name) !== undefined);

function menuItemsIn(node: ts.Node): ts.ObjectLiteralExpression[] {
  const found: ts.ObjectLiteralExpression[] = [];
  const visit = (child: ts.Node) => {
    if (ts.isObjectLiteralExpression(child) && isMenuItem(child)) {
      found.push(child);
      return;
    }

    ts.forEachChild(child, visit);
  };
  visit(node);
  return found;
}

function titleKeys(title: ts.Expression): string[] {
  const keys: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node)) {
      keys.push(node.text);
    }

    ts.forEachChild(node, visit);
  };
  visit(title);
  return keys;
}

function createsSomething(item: ts.ObjectLiteralExpression, sf: ts.SourceFile): boolean {
  const icon = propertyOf(item, 'icon');
  if (icon && ts.isIdentifier(icon) && CREATE_ICON.test(icon.text)) {
    return true;
  }

  const title = propertyOf(item, 'title');
  if (!title) {
    return false;
  }

  const isCall = (node: ts.Node) =>
    ts.isCallExpression(node) && node.expression.getText(sf) === 't';
  const keys: string[] = [];
  const visit = (node: ts.Node) => {
    if (isCall(node)) {
      keys.push(...titleKeys(node));
      return;
    }

    ts.forEachChild(node, visit);
  };
  visit(title);
  return keys.some((key) => wordsOf(key).some((word) => CREATE_WORDS.has(word)));
}

function declarationOf(sf: ts.SourceFile, name: string): ts.Node | undefined {
  let declaration: ts.Node | undefined;
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name) {
      declaration = node;
    }

    if (ts.isFunctionDeclaration(node) && node.name?.text === name) {
      declaration = node;
    }

    ts.forEachChild(node, visit);
  };
  visit(sf);
  return declaration;
}

function attribute(element: ts.JsxSelfClosingElement | ts.JsxOpeningElement, name: string) {
  for (const attr of element.attributes.properties) {
    if (ts.isJsxAttribute(attr) && attr.name.getText() === name) {
      return attr.initializer && ts.isJsxExpression(attr.initializer)
        ? attr.initializer.expression
        : undefined;
    }
  }

  return undefined;
}

type InspectedMenu = { file: string; line: number; items: number; createOnly: boolean };

function inspect(file: string): InspectedMenu[] {
  const source = readFileSync(file, 'utf8');
  if (!source.includes('BottomPopUpMenu')) {
    return [];
  }

  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const moreButtonOpeners: string[] = [];
  const menus: (ts.JsxSelfClosingElement | ts.JsxOpeningElement)[] = [];

  const collect = (node: ts.Node) => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = node.tagName.getText(sf);
      if (tag === 'BottomPopUpMenu') {
        menus.push(node);
      }

      if (tag === 'MenuButton' && !attribute(node, 'icon')) {
        const onPress = attribute(node, 'onPress');
        if (onPress) {
          moreButtonOpeners.push(onPress.getText(sf));
        }
      }
    }

    ts.forEachChild(node, collect);
  };
  collect(sf);

  const rel = relative(root, file).replace(/\\/g, '/');
  const results: InspectedMenu[] = [];
  for (const menu of menus) {
    const itemsExpression = attribute(menu, 'items');
    if (!itemsExpression) {
      continue;
    }

    let scope: ts.Node | undefined = itemsExpression;
    const reference = ts.isCallExpression(itemsExpression)
      ? itemsExpression.expression
      : itemsExpression;
    if (ts.isIdentifier(reference)) {
      scope = declarationOf(sf, reference.text);
    }

    if (!scope) {
      continue;
    }

    const items = menuItemsIn(scope);
    if (items.length === 0) {
      continue;
    }

    const visible = attribute(menu, 'visible');
    const setter =
      visible && ts.isIdentifier(visible)
        ? `set${visible.text[0].toUpperCase()}${visible.text.slice(1)}`
        : null;
    const openedByMoreButton = setter
      ? moreButtonOpeners.some((opener) => opener.includes(`${setter}(true)`))
      : false;
    const allCreate = items.every((item) => createsSomething(item, sf));
    const line = sf.getLineAndCharacterOfPosition(menu.getStart(sf)).line + 1;
    results.push({
      file: rel,
      line,
      items: items.length,
      createOnly: allCreate && (items.length === 1 || openedByMoreButton),
    });
  }

  return results;
}

describe('a menu is never the only way to create', () => {
  const menus = sourceFiles(join(root, 'components'))
    .concat(sourceFiles(join(root, 'app', 'app')))
    .flatMap(inspect);

  it('reads enough menus to mean something', () => {
    expect(menus.length).toBeGreaterThan(15);
  });

  it('has no bottom-sheet menu whose only items create something', () => {
    const violations = menus
      .filter((menu) => menu.createOnly)
      .filter((menu) => !ALLOWED_CREATE_ONLY_MENUS[menu.file])
      .map(
        (menu) => `${menu.file}:${menu.line} (${menu.items} item${menu.items === 1 ? '' : 's'})`
      );
    expect(violations).toEqual([]);
  });

  it('keeps an allowlist entry only while it still matches a menu', () => {
    const files = new Set(menus.filter((menu) => menu.createOnly).map((menu) => menu.file));
    expect(Object.keys(ALLOWED_CREATE_ONLY_MENUS).filter((file) => !files.has(file))).toEqual([]);
  });

  it('recognises a lone create item', () => {
    const sf = ts.createSourceFile(
      'sample.tsx',
      "const items = [{ icon: Plus, title: t('notes.new'), onPress: () => {} }];",
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    );
    const [item] = menuItemsIn(sf);
    expect(createsSomething(item, sf)).toBe(true);
  });

  it('does not treat edit, duplicate or delete as creating', () => {
    const sf = ts.createSourceFile(
      'sample.tsx',
      "const items = [{ icon: Pencil, title: t('notes.noteMenu.edit'), onPress: () => {} }, { icon: Trash2, title: t('common.delete'), onPress: () => {} }];",
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    );
    expect(menuItemsIn(sf).map((item) => createsSomething(item, sf))).toEqual([false, false]);
  });
});
