import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import * as ts from 'typescript';

const root = join(__dirname, '..', '..');

const FIX_MESSAGE =
  'A class name is glued to its neighbour inside a className template literal. ' +
  'Move the space outside the ${} (write `a ${x ? "b" : ""}`, not `a${x ? " b" : ""}`): ' +
  'Prettier trims spaces inside a string literal, so the classes fuse into one unknown class.\n';

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (name === '__tests__' || name === 'node_modules') {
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

function producedLiterals(node: ts.Expression): string[] {
  if (ts.isParenthesizedExpression(node)) {
    return producedLiterals(node.expression);
  }

  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return [node.text];
  }

  if (ts.isConditionalExpression(node)) {
    return [...producedLiterals(node.whenTrue), ...producedLiterals(node.whenFalse)];
  }

  if (
    ts.isBinaryExpression(node) &&
    (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
      node.operatorToken.kind === ts.SyntaxKind.BarBarToken)
  ) {
    return producedLiterals(node.right);
  }

  return [];
}

function gluedClassNames(file: string, source: string): string[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];

  const checkTemplate = (template: ts.TemplateExpression) => {
    const spans = template.templateSpans;
    spans.forEach((span, index) => {
      const before = index === 0 ? template.head.text : spans[index - 1].literal.text;
      const after = span.literal.text;
      const gluedLeft = before.length > 0 ? !/\s$/.test(before) : index > 0;
      const gluedRight = after.length > 0 ? !/^\s/.test(after) : index < spans.length - 1;
      const line = sf.getLineAndCharacterOfPosition(span.expression.getStart(sf)).line + 1;

      for (const literal of producedLiterals(span.expression)) {
        if (literal === '') {
          continue;
        }

        if ((gluedLeft && !/^\s/.test(literal)) || (gluedRight && !/\s$/.test(literal))) {
          found.push(`${file}:${line} "${literal}"`);
        }
      }
    });
  };

  const scan = (node: ts.Node) => {
    if (ts.isTemplateExpression(node)) {
      checkTemplate(node);
    }

    node.forEachChild(scan);
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxAttribute(node) && /classname$/i.test(node.name.getText(sf)) && node.initializer) {
      scan(node.initializer);
    }

    node.forEachChild(visit);
  };
  visit(sf);

  return found;
}

describe('glued class names', () => {
  it('no className template literal glues a class name to its neighbour', () => {
    const offenders: string[] = [];
    for (const file of [
      ...sourceFiles(join(root, 'app')),
      ...sourceFiles(join(root, 'components')),
      ...sourceFiles(join(root, 'node_modules', 'platework', 'src')),
    ]) {
      const rel = relative(root, file).replace(/\\/g, '/');
      offenders.push(...gluedClassNames(rel, readFileSync(file, 'utf8')));
    }

    expect(offenders.length === 0 ? '' : FIX_MESSAGE + offenders.join('\n')).toBe('');
  });

  it('flags a glued literal and accepts the same literal with the space outside', () => {
    const glued = "const a = <V className={`a${x ? '' : 'b'}`} />;";
    const spaced = "const a = <V className={`a ${x ? '' : 'b'}`} />;";

    expect(gluedClassNames('a.tsx', glued)).toEqual(['a.tsx:1 "b"']);
    expect(gluedClassNames('a.tsx', spaced)).toEqual([]);
  });
});
