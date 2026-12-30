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
