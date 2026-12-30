import fs from 'fs';
import path from 'path';
import ts from 'typescript';

const ROOT = path.join(__dirname, '../..');

const WRITES_FOR_MODELS =
  /from '[^']*\/(promptText|promptUnit|weekdayLabel|coachAI|coachNutritionTypes|prompts|structuredChat)'/;

const PROSE = /(^|[\s("'])\p{L}{2,}[,:;.!?]?\s+\p{L}{2,}([\s,:;.!?)"']|$)/u;
const LABEL_AROUND_A_VALUE = /(^\s*\(?\p{L}{3,}\s)|(\s\p{L}{3,}[:)]?\s*$)|\(\p{L}{3,}\s$/u;

const NEVER_SENT = /^(console\.\w+|report\w+|handleError|capture\w+|require)$/;

const ALLOWED: Record<string, { reason: string; texts: string[] }> = {
  'utils/aiErrors.ts': {
    reason: 'error messages, and the provider wording an error is matched against',
    texts: [
      'The API key was rejected',
      'The AI request timed out',
      'The AI request was cancelled',
      'The on-device AI is not available',
      'api key',
      'timed out',
      'fetch failed:',
      'network request failed',
      'Musclog Iron',
    ],
  },
  'utils/coachAI.ts': { reason: 'matched against a provider error', texts: ['credit balance'] },
  'utils/llmRetry.ts': {
    reason: 'logs and matched errors',
    texts: ['daily limit', '[coachAI]', 'connection failure'],
  },
  'utils/providerPolicy.ts': { reason: 'a log line', texts: ['[coachAI]'] },
  'utils/mealPlanPublicResources.ts': {
    reason: 'the published example file stays English',
    texts: ['banana', 'Banana', 'Nutella hazelnut spread'],
  },
};

const SEEN_BY_THE_PERSON: { reason: string; keys: string[] }[] = [
  {
    reason: 'errors shown in the chat, a snackbar or a sheet',
    keys: ['errors.', 'coach.errors.', '.i18nKey', '.errorKey', 'meals.generateAI.'],
  },
  {
    reason: 'messages the app writes into the chat',
    keys: [
      'coach.success.',
      'coach.feedback.request.',
      'coach.imageSent',
      'coach.onDevicePainReply',
    ],
  },
  {
    reason: 'names saved with the data and shown in lists',
    keys: [
      'coach.seeded.memoryTitle',
      'coach.seeded.mealPlanMealName',
      'meals.customMeal',
      'workouts.plans.defaultAiPlanName',
      'workoutImport.fallback',
      'food.externalMealPlan.',
      'persona.nameKey',
    ],
  },
];

const ON_SCREEN = /^(app|components|context|widgets)\//;
const HIDDEN_FIELDS = ['userMessage', 'systemPrompt', 'sumMsg', 'sumUserMsg', 'summarizedMessage'];
const VISIBLE_FIELD = 'msg4User';
const SAVES_A_CHAT_MESSAGE = /(^|\.)saveMessage$/;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : sourceFiles(file);
    }

    return /\.tsx?$/.test(entry.name) ? [file] : [];
  });
}

function sentencesIn(file: string, source: string): { line: number; text: string }[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const found: { line: number; text: string }[] = [];
  const add = (node: ts.Node, text: string) =>
    found.push({ line: tree.getLineAndCharacterOfPosition(node.getStart()).line + 1, text });

  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node) || ts.isThrowStatement(node)) {
      return;
    }

    if (ts.isNewExpression(node) && /Error$/.test(node.expression.getText())) {
      return;
    }

    if (ts.isCallExpression(node) && NEVER_SENT.test(node.expression.getText())) {
      return;
    }

    if (ts.isStringLiteralLike(node)) {
      if (PROSE.test(node.text)) {
        add(node, node.text);
      }

      return;
    }

    if (ts.isTemplateExpression(node)) {
      const parts = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)];
      if (parts.some((part) => PROSE.test(part) || LABEL_AROUND_A_VALUE.test(part))) {
        add(node, node.getText());
      }

      node.templateSpans.forEach((span) => visit(span.expression));
      return;
    }

    ts.forEachChild(node, visit);
  };
  visit(tree);

  return found;
}

function translationKeyOf(node: ts.Node): string | null {
  return ts.isCallExpression(node) &&
    /^(t|i18n\.t)$/.test(node.expression.getText()) &&
    node.arguments.length > 0
    ? node.arguments[0].getText().replace(/^['"`]|['"`]$/g, '')
    : null;
}

function contains(node: ts.Node, test: (child: ts.Node) => boolean): boolean {
  return test(node) || !!ts.forEachChild(node, (child) => contains(child, test) || undefined);
}

const usesLocale = (node: ts.Node) => contains(node, (child) => translationKeyOf(child) !== null);

const usesPrompts = (node: ts.Node) =>
  contains(
    node,
    (child) => ts.isIdentifier(child) && /^(prompts|englishPrompts|promptText)$/.test(child.text)
  );

function languageProblemsIn(file: string, source: string): string[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const problems: string[] = [];
  const at = (node: ts.Node) =>
    `${file}:${tree.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;

  const visit = (node: ts.Node): void => {
    const key = translationKeyOf(node);
    if (
      key !== null &&
      !ON_SCREEN.test(file) &&
      WRITES_FOR_MODELS.test(source) &&
      !SEEN_BY_THE_PERSON.some(({ keys }) =>
        keys.some((seen) => (seen.startsWith('.') ? key.endsWith(seen) : key.startsWith(seen)))
      )
    ) {
      problems.push(`${at(node)} ${key} is in the app language: does a person see it?`);
    }

    if (ts.isPropertyAssignment(node) && !ts.isObjectLiteralExpression(node.initializer)) {
      const name = node.name.getText();
      const call = node.parent.parent;
      const isSavedMessage =
        name === 'message' &&
        ts.isCallExpression(call) &&
        SAVES_A_CHAT_MESSAGE.test(call.expression.getText());

      if (HIDDEN_FIELDS.includes(name) && usesLocale(node.initializer)) {
        problems.push(`${at(node)} ${name} is only read by a model: use the prompt files`);
      }

      if ((name === VISIBLE_FIELD || isSavedMessage) && usesPrompts(node.initializer)) {
        problems.push(`${at(node)} ${name} is shown in the chat: use a locale key`);
      }
    }

    ts.forEachChild(node, visit);
  };
  visit(tree);

  return problems;
}

const found = ['constants', 'hooks', 'services', 'utils']
  .flatMap(sourceFiles)
  .map((file) => ({ file, source: fs.readFileSync(path.join(ROOT, file), 'utf8') }))
  .filter(({ source }) => WRITES_FOR_MODELS.test(source))
  .flatMap(({ file, source }) =>
    sentencesIn(file, source).map((sentence) => ({ file, ...sentence }))
  );

describe('code that writes for a model', () => {
  it('holds no sentence or label of its own: those go in data/<language>/prompts.json', () => {
    const hardcoded = found
      .filter(({ file, text }) => !ALLOWED[file]?.texts.some((allowed) => text.includes(allowed)))
      .map(({ file, line, text }) => `${file}:${line} ${text}`);

    expect(hardcoded).toEqual([]);
  });

  it('allows nothing that is no longer there', () => {
    const unused = Object.entries(ALLOWED).flatMap(([file, { texts }]) =>
      texts
        .filter((allowed) => !found.some((one) => one.file === file && one.text.includes(allowed)))
        .map((allowed) => `${file}: ${allowed}`)
    );

    expect(unused).toEqual([]);
  });

  it('catches a sentence and a label wrapped around a value', () => {
    const source = 'const a = "Answer in short sentences."; const b = `${name} (Day ${day})`;';

    expect(sentencesIn('sample.ts', source)).toHaveLength(2);
  });
});

describe('the language of a text', () => {
  const sources = [
    'app',
    'components',
    'constants',
    'context',
    'database',
    'hooks',
    'services',
    'utils',
    'widgets',
  ]
    .flatMap(sourceFiles)
    .map((file) => ({ file, source: fs.readFileSync(path.join(ROOT, file), 'utf8') }));

  it('is the prompt language for what only a model reads, the app language for what a person sees', () => {
    expect(sources.flatMap(({ file, source }) => languageProblemsIn(file, source))).toEqual([]);
  });

  it('is never the prompt language on a screen or in the database', () => {
    const readers = sources
      .filter(
        ({ file, source }) =>
          (ON_SCREEN.test(file) || file.startsWith('database/')) &&
          /from '[^']*\/promptText'/.test(source)
      )
      .map(({ file }) => file);

    expect(readers).toEqual([]);
  });

  it.each([
    ["const a = { userMessage: t('errors.x') };", 1],
    ["const a = { sumMsg: ok ? i18n.t('errors.x') : '' };", 1],
    ['const a = { msg4User: prompts.requests.insights };', 1],
    ['ChatService.saveMessage({ message: promptText(prompts.requests.insights) });', 1],
    ["import { prompts } from './promptText'; send(i18n.t('coach.newInstruction'));", 1],
    ["ChatService.saveMessage({ message: t('coach.newGreeting') });", 0],
    ['const a = { userMessage: prompts.requests.insights };', 0],
  ])('checks %s', (source, count) => {
    expect(languageProblemsIn('sample.ts', source)).toHaveLength(count);
  });
});
