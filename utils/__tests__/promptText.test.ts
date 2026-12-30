import fs from 'fs';
import Mustache from 'mustache';
import path from 'path';
import ts from 'typescript';

import { prompts, promptText, promptVariableNames } from '@/utils/promptText';

const ROOT = path.join(__dirname, '../..');

type Leaf = { path: string; text: string };

function leavesOf(value: unknown, at: string): Leaf[] {
  if (typeof value === 'string') {
    return [{ path: at, text: value }];
  }

  return Object.entries(value as object).flatMap(([key, child]) =>
    leavesOf(child, at ? `${at}.${key}` : key)
  );
}

function isTemplate(value: unknown): value is string | string[] {
  return (
    typeof value === 'string' ||
    (Array.isArray(value) && value.every((line) => typeof line === 'string'))
  );
}

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : sourceFiles(file);
    }

    return /\.tsx?$/.test(entry.name) ? [file] : [];
  });
}

const promptUsers = ['app', 'components', 'constants', 'hooks', 'services', 'utils']
  .flatMap(sourceFiles)
  .map((file) => ({ file, source: fs.readFileSync(path.join(ROOT, file), 'utf8') }))
  .filter(({ source }) => /import \{[^}]*\bprompts\b[^}]*\} from '[^']*promptText'/.test(source))
  .map(({ file, source }) => ({
    file,
    tree: ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true),
  }));

describe('promptText', () => {
  it('fills variables and joins a list of lines', () => {
    expect(promptText(['Hi {{name}}.', '', 'You ate {{count}}.'], { name: 'Ana', count: 0 })).toBe(
      'Hi Ana.\n\nYou ate 0.'
    );
  });

  it('never escapes a value or reads it as a template', () => {
    expect(promptText('Meal: {{name}}', { name: `<b>"Mac & cheese"</b> {{other}} 'x'` })).toBe(
      `Meal: <b>"Mac & cheese"</b> {{other}} 'x'`
    );
  });

  it('refuses to send a text with a hole in it', () => {
    expect(() => promptText('Hi {{name}}, {{day}}', { name: 'Ana' })).toThrow('day');
  });
});

describe('data/en-us/prompts.json', () => {
  it('uses plain {{variables}} only, so the logic stays in the code', () => {
    const wrong = leavesOf(prompts, '').filter(({ text }) => {
      const tags = Mustache.parse(text).filter(([type]) => type !== 'text');
      const written = text.match(/\{\{[a-z][A-Za-z0-9]*\}\}/g) ?? [];

      return (
        tags.some(([type]) => type !== 'name') ||
        tags.length !== written.length ||
        text.split('{{').length - 1 !== written.length
      );
    });
    expect(wrong.map((leaf) => leaf.path)).toEqual([]);
  });

  it('has no line break inside a string: a text of several lines is a list', () => {
    expect(leavesOf(prompts, '').filter(({ text }) => text.includes('\n'))).toEqual([]);
  });

  it('gives every text it names exactly the variables that text has', () => {
    const problems: string[] = [];
    let checked = 0;

    for (const { file, tree } of promptUsers) {
      const aliases = new Map<string, unknown>([['prompts', prompts]]);
      const resolve = (node: ts.Expression): unknown => {
        if (ts.isIdentifier(node)) {
          return aliases.get(node.text);
        }

        if (!ts.isPropertyAccessExpression(node)) {
          return undefined;
        }

        const parent = resolve(node.expression);
        return parent && typeof parent === 'object'
          ? (parent as Record<string, unknown>)[node.name.text]
          : undefined;
      };
      const templates = (node: ts.Expression): unknown[] =>
        ts.isConditionalExpression(node)
          ? [...templates(node.whenTrue), ...templates(node.whenFalse)]
          : [resolve(node)];

      const visit = (node: ts.Node): void => {
        if (ts.isVariableDeclaration(node) && node.initializer) {
          const value = resolve(node.initializer);
          if (value && ts.isIdentifier(node.name)) {
            aliases.set(node.name.text, value);
          } else if (value && ts.isObjectBindingPattern(node.name)) {
            for (const element of node.name.elements) {
              const key = (element.propertyName ?? element.name).getText();
              aliases.set(element.name.getText(), (value as Record<string, unknown>)[key]);
            }
          }
        }

        if (
          ts.isCallExpression(node) &&
          ts.isIdentifier(node.expression) &&
          node.expression.text === 'promptText'
        ) {
          const [template, variables] = node.arguments;
          const known =
            !variables ||
            (ts.isObjectLiteralExpression(variables) &&
              !variables.properties.some(ts.isSpreadAssignment));
          const given =
            variables && ts.isObjectLiteralExpression(variables)
              ? variables.properties.map((property) => property.name?.getText() ?? '')
              : [];
          for (const text of known ? templates(template).filter(isTemplate) : []) {
            checked += 1;
            const needed = [...new Set(promptVariableNames(text))].sort();
            if (needed.join() !== [...given].sort().join()) {
              problems.push(`${file}: ${template.getText()} needs [${needed}], gets [${given}]`);
            }
          }
        }

        ts.forEachChild(node, visit);
      };
      visit(tree);
    }

    expect(problems).toEqual([]);
    expect(checked).toBeGreaterThan(100);
  });

  it('holds no group of texts that no code names', () => {
    const words = new Set<string>();
    for (const { tree } of promptUsers) {
      const visit = (node: ts.Node): void => {
        if (ts.isIdentifier(node) || ts.isStringLiteral(node)) {
          words.add(node.text);
        }

        ts.forEachChild(node, visit);
      };
      visit(tree);
    }

    const unread = Object.entries(prompts).flatMap(([area, texts]) =>
      Object.keys(texts)
        .filter((key) => !words.has(area) || !words.has(key))
        .map((key) => `${area}.${key}`)
    );
    expect(unread).toEqual([]);
  });
});
