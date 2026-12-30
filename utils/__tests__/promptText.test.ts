import fs from 'fs';
import Mustache from 'mustache';
import path from 'path';
import ts from 'typescript';

import {
  DEFAULT_PROMPT_LANGUAGE,
  PROMPT_LANGUAGES,
  type PromptLanguage,
} from '@/constants/promptLanguages';
import { setPromptLanguage } from '@/utils/promptLanguage';
import { englishPrompts, prompts, promptText, promptVariableNames } from '@/utils/promptText';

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
  .filter(({ source }) =>
    /import \{[^}]*\b(?:prompts|englishPrompts)\b[^}]*\} from '[^']*promptText'/.test(source)
  )
  .map(({ file, source }) => ({
    file,
    tree: ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true),
  }));

const textsIn = (language: PromptLanguage): unknown =>
  JSON.parse(fs.readFileSync(path.join(ROOT, `data/${language}/prompts.json`), 'utf8'));

type Shape = { path: string; kind: string; variables: string };

function shapeOf(value: unknown, at = ''): Shape[] {
  if (isTemplate(value)) {
    return [
      {
        path: at,
        kind: Array.isArray(value) ? 'lines' : 'text',
        variables: [...new Set(promptVariableNames(value))].sort().join(),
      },
    ];
  }

  return Object.entries(value as object).flatMap(([key, child]) =>
    shapeOf(child, at ? `${at}.${key}` : key)
  );
}

afterEach(() => setPromptLanguage(DEFAULT_PROMPT_LANGUAGE));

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

describe('the prompt language', () => {
  it('is English until another one is set', () => {
    expect({ ...prompts }).toEqual(textsIn('en-US'));
  });

  it.each(PROMPT_LANGUAGES)('reads every text in %s once it is set', (language) => {
    setPromptLanguage(language);
    expect({ ...prompts }).toEqual(textsIn(language));
    expect(englishPrompts).toEqual(textsIn('en-US'));
  });

  it.each(PROMPT_LANGUAGES)(
    'has the same texts and variables in %s, in the same order',
    (language) => {
      expect(shapeOf(textsIn(language))).toEqual(shapeOf(englishPrompts));
    }
  );

  it('is never fixed by a text read while a module loads', () => {
    const frozen: string[] = [];
    for (const { file, tree } of promptUsers) {
      const visit = (node: ts.Node): void => {
        if (ts.isImportDeclaration(node) || ts.isFunctionLike(node)) {
          return;
        }

        if (ts.isIdentifier(node) && node.text === 'prompts') {
          const { line } = tree.getLineAndCharacterOfPosition(node.getStart());
          frozen.push(`${file}:${line + 1}`);
        }

        ts.forEachChild(node, visit);
      };
      visit(tree);
    }

    expect(frozen).toEqual([]);
  });
});

describe.each(PROMPT_LANGUAGES)('data/%s/prompts.json', (language) => {
  const texts = textsIn(language);

  it('uses plain {{variables}} only, so the logic stays in the code', () => {
    const wrong = leavesOf(texts, '').filter(({ text }) => {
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

  it('fills the voice examples with the words that were said and the same fixed values', () => {
    const examplesOf = (source: unknown) =>
      Object.values((source as typeof englishPrompts).voice.tools).flatMap((tool) => [
        ...tool.promptExamples.map(({ say, command }) => ({ say, values: command })),
        ...tool.native.examples.map((example) => ({ say: example.say, values: example.arguments })),
      ]);
    const read = ({ say, values }: { say: string; values: string }) => {
      const { food, text, ...fixed } = JSON.parse(values) as Record<string, string>;
      const spoken = [food, text].filter((words) => words !== undefined);

      return {
        fixed: { ...fixed, spoken: spoken.length },
        unsaid: spoken.filter((words) => !say.toLowerCase().includes(words.toLowerCase())),
      };
    };
    const examples = examplesOf(texts).map(read);

    expect(examples.flatMap(({ unsaid }) => unsaid)).toEqual([]);
    expect(examples.map(({ fixed }) => fixed)).toEqual(
      examplesOf(englishPrompts)
        .map(read)
        .map(({ fixed }) => fixed)
    );
  });

  it('has no line break inside a string: a text of several lines is a list', () => {
    expect(leavesOf(texts, '').filter(({ text }) => text.includes('\n'))).toEqual([]);
  });
});

describe('the code that reads the prompts', () => {
  it('gives every text it names exactly the variables that text has', () => {
    const problems: string[] = [];
    let checked = 0;

    for (const { file, tree } of promptUsers) {
      const aliases = new Map<string, unknown>([
        ['prompts', prompts],
        ['englishPrompts', englishPrompts],
      ]);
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
