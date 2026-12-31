import fs from 'fs';
import path from 'path';
import ts from 'typescript';

const ROOT = path.join(__dirname, '../..');

const WRITES_FOR_MODELS =
  /from '[^']*\/(promptText|promptUnit|weekdayLabel|coachAI|coachNutritionTypes|prompts|structuredChat)'/;

const PROSE = /(^|[\s("'-])\p{L}{2,}[,:;.!?]?\s+\p{L}{2,}([\s,:;.!?)"'-]|$)/u;
const LABEL_AROUND_A_VALUE = /(^\s*\(?\p{L}{3,}\s)|(\s\p{L}{3,}[:)]?\s*$)|\(\p{L}{3,}\s$/u;

const CLASS_CHARACTERS = /^[\sa-z0-9[\]()#%.:/_!&>~=,'*+-]*$/u;
const LONE_LABEL = /^[\s#*-]*\p{Lu}\p{Ll}+\s?:\s*$/u;
const LONE_WORD = /^\p{Lu}\p{Ll}{2,}$/u;

const NEVER_SENT = /^(console\.\w+|report\w+|handleError|capture\w+|require|t|i18n\.t)$/;
const PRESENTATION_ATTRIBUTE = /className|style|testID/i;

const NOT_SOURCE = ['__tests__', 'node_modules'];

const SCANNED = [
  'app',
  'components',
  'constants',
  'context',
  'database',
  'hooks',
  'services',
  'utils',
  'widgets',
];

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

const DEV_SCREENS = 'app/app/test/';

const NOT_FOR_MODELS: { reason: string; paths: string[] }[] = [
  { reason: 'development screens, stubbed out of a release', paths: [DEV_SCREENS] },
  {
    reason: 'the website, which calls no model',
    paths: [
      'app/(website)/',
      'components/website/',
      'app/+html.tsx',
      'utils/blogMarkdownGallery.ts',
      'utils/blogPosts.server.ts',
    ],
  },
  {
    reason: 'demo, fixture and bench data',
    paths: [
      'database/seeders/',
      'constants/debugShortcuts.ts',
      'components/premium/premiumFixtureStates.ts',
      'components/supporter/supporterFixtureStates.ts',
      'utils/decodeGameBoySave.demo.ts',
      'utils/localAiBench.ts',
      'utils/optical/bench.ts',
    ],
  },
  {
    reason: 'SQL and database errors',
    paths: [
      'database/migrations/',
      'database/dbBootCoordinator.ts',
      'database/dbDurability.ts',
      'database/exportDbCore.ts',
      'database/importDb.ts',
      'database/preMigrationCapture.ts',
      'database/quietWrites.ts',
      'database/retryOnResetError.ts',
      'database/schemaToZod.ts',
      'database/verify.ts',
      'database/services/DatabaseRepairService.ts',
      'database/services/MigrationService.ts',
      'database/services/MigrationService.web.ts',
      'utils/legacyV1Backup.ts',
    ],
  },
  {
    reason: 'error and log messages',
    paths: [
      'components/camera/useLabelScanSession.ts',
      'components/camera/useMealPhotoEstimate.ts',
      'components/camera/useMealTextEstimate.ts',
      'components/cameraShutter.ts',
      'components/cameraWarmUp.ts',
      'components/modals/GenericEditModal/useEditRecord.ts',
      'database/services/AppExerciseCatalogueService.ts',
      'database/services/DebugDumpService.ts',
      'hooks/useActiveWorkout.ts',
      'hooks/useChartCapture.web.ts',
      'hooks/useEmpiricalTDEE.ts',
      'hooks/useFoodPortions.ts',
      'hooks/useFoodProductDetails.ts',
      'hooks/useGalleryCaptureFlow.ts',
      'hooks/useOldDatabaseMigration.ts',
      'hooks/usePaginatedDataLog.ts',
      'hooks/useRecentFoodHistory.ts',
      'hooks/useRequestSequence.ts',
      'hooks/useWorkoutSessionState.ts',
      'hooks/useWorkoutTemplateDetails.ts',
      'hooks/useWorkoutTemplates.ts',
      'services/cnf/cnfCatalogueStore.ts',
      'services/localModels/modelDownload.ts',
      'services/localModels/modelInstall.ts',
      'services/mealPrep.ts',
      'services/premium/',
      'services/scales/liveSession.ts',
      'utils/aiReplyReport.ts',
      'utils/aiSchemaValidate.ts',
      'utils/cnf/cnfDataset.ts',
      'utils/freshStart/state.ts',
      'utils/hostedAiError.ts',
      'utils/llmUsage.ts',
      'utils/localModels/install.ts',
      'utils/optical/gzip.ts',
      'utils/premium/hostedClient.ts',
      'utils/promptSanitizer.ts',
      'utils/rules/',
      'utils/segmentAndScorePipeline.ts',
      'utils/share/shareEnvelope.ts',
      'utils/shortSession.ts',
      'utils/whatsNew/schema.ts',
    ],
  },
  {
    reason: 'word lists that read what a person says or a file holds',
    paths: [
      'hooks/useMealCards.ts',
      'utils/coachContext/dateLexicon.ts',
      'utils/cycle/externalImport.ts',
      'utils/nutritionCalculator.ts',
      'utils/painMention.ts',
      'utils/promptInjectionPhrases.ts',
      'utils/shoppingUnits.ts',
      'utils/voiceCommand/mealWords.ts',
      'utils/voiceCommand/spokenCardio.ts',
      'utils/voiceCommand/spokenMeasurement.ts',
      'utils/voiceCommand/spokenMeasurementWords.ts',
      'utils/voiceCommand/spokenNumbers.ts',
      'utils/voiceCommand/workoutWords.ts',
      'utils/workoutHistory.ts',
      'utils/workoutImport/exerciseMatch.ts',
      'utils/workoutImport/foreignExerciseNames.ts',
      'utils/workoutImport/rows.ts',
      'utils/workoutImport/sources.ts',
      'utils/workoutVoice/spokenWorkout.ts',
    ],
  },
  {
    reason: 'stored values, product names, formats and fixed wire text',
    paths: [
      'constants/localModels.ts',
      'constants/speechModels.ts',
      'components/modals/DatePickerModal.tsx',
      'components/modals/ExerciseGoalCreationModal.tsx',
      'components/modals/exercisePicker/exercisePickerModel.ts',
      'components/settings/OwnKeyProviderSection.tsx',
      'components/cloud/cloudCopy.ts',
      'services/cloud/cloudClient.ts',
      'services/healthConnectConstants.ts',
      'services/localModels/localToolMessages.ts',
      'services/scales/adapterRegistry.ts',
      'components/ConfettiOverlay.web.tsx',
      'hooks/useBlogGalleries.ts',
      'utils/cycle/appointmentSummary.ts',
      'utils/appVersionLabel.ts',
      'utils/calendarDate.ts',
      'utils/feedbackLinks.ts',
      'utils/onboardingTraining.ts',
      'utils/optical/gameBoyExport.ts',
      'utils/scales/broadcast/',
      'utils/workout.ts',
    ],
  },
  {
    reason: 'the titles of published studies, cited as published',
    paths: ['components/health/calculationSources.ts'],
  },
  {
    reason: 'what a widget holds before the app first writes it in the app language',
    paths: ['widgets/'],
  },
  {
    reason: 'an error class, a shared-record label and a health record title no screen translates',
    paths: [
      'database/services/WorkoutService.ts',
      'database/services/ProgressService.ts',
      'database/share/buildWorkoutShare.ts',
      'services/healthConnectWorkout.ts',
    ],
  },
];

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
      return NOT_SOURCE.includes(entry.name) ||
        file === 'services/premium-worker' ||
        file === 'services/cloud-worker'
        ? []
        : sourceFiles(file);
    }

    return /\.tsx?$/.test(entry.name) ? [file] : [];
  });
}

function isClassList(text: string): boolean {
  const names = text.split(/\s+/).filter(Boolean);

  return (
    CLASS_CHARACTERS.test(text) &&
    !names.some((name) => name.endsWith(':')) &&
    names.filter((name) => /[-:[]/.test(name)).length * 2 >= names.length
  );
}

const isProse = (text: string) => (PROSE.test(text) || LONE_LABEL.test(text)) && !isClassList(text);

function isFallbackWord(node: ts.StringLiteralLike): boolean {
  const { parent } = node;

  return (
    LONE_WORD.test(node.text) &&
    ts.isBinaryExpression(parent) &&
    parent.right === node &&
    (parent.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken ||
      parent.operatorToken.kind === ts.SyntaxKind.BarBarToken)
  );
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

    if (ts.isJsxAttribute(node) && PRESENTATION_ATTRIBUTE.test(node.name.getText())) {
      return;
    }

    if (ts.isStringLiteralLike(node)) {
      if (isProse(node.text) || isFallbackWord(node)) {
        add(node, node.text);
      }

      return;
    }

    if (ts.isTemplateExpression(node)) {
      const parts = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)];
      if (
        parts.some(
          (part) => isProse(part) || (LABEL_AROUND_A_VALUE.test(part) && !isClassList(part))
        )
      ) {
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

const sources = SCANNED.flatMap(sourceFiles).map((file) => ({
  file,
  source: fs.readFileSync(path.join(ROOT, file), 'utf8'),
}));

const found = sources.flatMap(({ file, source }) =>
  sentencesIn(file, source).map((sentence) => ({ file, ...sentence }))
);

const isUnder = (file: string, entry: string) =>
  entry.endsWith('/') ? file.startsWith(entry) : file === entry;

const isExempt = (file: string) =>
  NOT_FOR_MODELS.some(({ paths }) => paths.some((entry) => isUnder(file, entry)));

describe('code that writes for a model', () => {
  it('holds no sentence or label of its own: those go in data/<language>/prompts.json', () => {
    const hardcoded = found
      .filter(({ file }) => !isExempt(file))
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

  it('exempts no file that writes for a model, and nothing that no longer needs it', () => {
    const entries = NOT_FOR_MODELS.flatMap(({ paths }) => paths);
    const writers = sources
      .filter(
        ({ file, source }) =>
          isExempt(file) && !file.startsWith(DEV_SCREENS) && WRITES_FOR_MODELS.test(source)
      )
      .map(({ file }) => file);
    const unused = entries.filter((entry) => !found.some((one) => isUnder(one.file, entry)));

    expect(writers).toEqual([]);
    expect(unused).toEqual([]);
  });

  it.each([
    ["const a = 'Answer in short sentences.';", 1],
    ['const b = `${name} (Day ${day})`;', 1],
    ["const c = 'Today:';", 1],
    ["const d = name ?? 'Unknown';", 1],
    ["const e = 'use whole-number grams';", 1],
    ["const f = 'flex-row items-center gap-2';", 0],
    ["const g = { kind: 'Gemini' };", 0],
    ["const h = t('errors.something went wrong');", 0],
  ])('reads %s', (source, count) => {
    expect(sentencesIn('sample.ts', source)).toHaveLength(count);
  });
});

describe('the language of a text', () => {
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
