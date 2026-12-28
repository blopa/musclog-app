import type { LabelEnergyUnitChoice } from '@/constants/settings';
import i18n, { DEFAULT_LANG } from '@/lang/lang';
import {
  type DiaryScope,
  getDiaryCritiquePrompt,
  getPeriodReviewPrompt,
  type ReviewPrompt,
} from '@/services/coachReviewPrompts';
import type { OcrResult } from '@/services/OcrService';
import { getEstimateMacrosFunctions, getGenerateMealPlanFunctions } from '@/utils/aiToolSchemas';
import type {
  GenerateMealPlanResponse,
  MacroEstimate,
  NutritionEntry,
} from '@/utils/coachNutritionTypes';

import { notifyUserFacingAiError } from './aiErrorNotice';
import { AiCancelledError } from './aiErrors';
import { withFailover } from './aiFailover';
import {
  type AiLabelProduct,
  labelEstimateToProduct,
  type LabelReply,
  labelReplyToEstimate,
} from './aiLabelProduct';
import { reviewAndRevise, runSamples, sameValue } from './aiPasses';
import { getExtractionArbiterMessage, getPlanReviewInstruction } from './aiReviewPrompts';
import { EXTRACTION_FIRST_READINGS, extractionSamples, THINKING_PIPELINE } from './aiThinkingLevel';
import {
  type CalculateVolumeResponse,
  type ChatHistoryEntry,
  type CoachAIConfig,
  type CoachStream,
  type FollowUp,
  foundationFoodsFor,
  generateInsight,
  generateStructured,
  generateWithImagesStructured,
  type GenerateWorkoutPlanResponse,
  mealSchemaDialect,
  type ParsedWorkout,
  reportAiError,
  schemaOfFunction,
  thinkingLevelFor,
} from './coachAI';
import type { CoachContextSource } from './coachContext/contextSources';
import { combineExtractions } from './extractionConsensus';
import { resolveFoundationRefsInMeals } from './foundationFoodList';
import { type LabelText, readPrintedLabel } from './labelNutrients';
import { ocrRowsText } from './ocrRows';
import type { PeriodReviewAreas } from './periodReviewRange';
import { mealPlanFindings, workoutPlanFindings, workoutVolumeFindings } from './planFindings';
import {
  createWorkoutPlanPrompt,
  getCalculateNextWorkoutVolumeFunctions,
  getCalculateNextWorkoutVolumePrompt,
  getExtractMacrosFromLabelPrompt,
  getExtractMacrosFromLabelTextPrompt,
  getGenerateMealPlanPrompt,
  getGenerateWorkoutPlanFunctions,
  getNutritionInsightsPrompt,
  getParsePastWorkoutsFunctions,
  getParsePastWorkoutsPrompt,
  getParseRetrospectiveNutritionFunctions,
  getRecentWorkoutInsightsPromptByLogId,
  getRecentWorkoutsInsightsPrompt,
  getRetrospectiveNutritionPrompt,
  getWorkoutInsightsPrompt,
  getWorkoutVolumeInsightsPrompt,
  withCustomPrompts,
} from './prompts';
import { prepareChatText, wrapUserContent } from './promptSanitizer';
import { providerPolicyFor } from './providerPolicy';
import { isCloudDialect } from './structuredDialect';

const INSIGHTS_USER_MESSAGE = 'Based on the data above, provide your analysis and insights.';

async function generatePlan<T>(
  config: CoachAIConfig,
  request: (followUp?: FollowUp) => Promise<T | null | undefined>,
  findingsOf: (answer: T) => string[]
): Promise<T | null> {
  const draft = await request();
  if (draft == null) {
    return null;
  }

  const pipeline = THINKING_PIPELINE[await thinkingLevelFor(config)];
  const rounds = pipeline.reviewRounds;
  if (rounds === 0) {
    return draft;
  }

  return reviewAndRevise<T>({
    draft,
    rounds,
    critique: (current) =>
      request({
        answer: JSON.stringify(current),
        instruction: getPlanReviewInstruction(findingsOf(current)),
      }),
    accept: (current, revised) => findingsOf(revised).length <= findingsOf(current).length,
    onError: (error) => reportAiError(error, 'coachAI.reviewPlan'),
    isUnchanged: pipeline.earlyExit ? sameValue : undefined,
  });
}

async function userFacing<T>(name: string, run: () => Promise<T | null>): Promise<T | null> {
  try {
    return await run();
  } catch (error) {
    notifyUserFacingAiError(error);
    reportAiError(error, `coachAI.${name}`);

    return null;
  }
}

function remarksMessage(userRemarks?: string): string {
  return userRemarks?.trim()
    ? `User's remarks before analysis: ${userRemarks.trim()}\n\nProvide your analysis.`
    : INSIGHTS_USER_MESSAGE;
}

export type CoachReview = { text: string; sources: CoachContextSource[] };

async function runReview(
  name: string,
  config: CoachAIConfig,
  buildPrompt: () => Promise<ReviewPrompt>,
  options: { userMessage?: string; stream?: CoachStream } = {}
): Promise<CoachReview | null> {
  return userFacing(name, async () => {
    const { prompt, sources } = await buildPrompt();
    const text = await generateInsight(
      config,
      prompt,
      options.userMessage ?? INSIGHTS_USER_MESSAGE,
      undefined,
      options.stream
    );

    return text ? { text, sources } : null;
  });
}

function conversationTranscript(history: readonly ChatHistoryEntry[]): string {
  return history
    .map((entry) =>
      entry.role === 'user' ? `User: ${prepareChatText(entry.content)}` : `Coach: ${entry.content}`
    )
    .join('\n\n');
}

async function runInsight(
  name: string,
  config: CoachAIConfig,
  buildSystemPrompt: () => Promise<string>,
  options: { userMessage?: string; recent?: ChatHistoryEntry[]; stream?: CoachStream } = {}
): Promise<string | null> {
  return userFacing(
    name,
    async () =>
      (await generateInsight(
        config,
        await buildSystemPrompt(),
        options.userMessage ?? INSIGHTS_USER_MESSAGE,
        options.recent,
        options.stream
      )) || null
  );
}

async function getNutritionInsightsJob(
  config: CoachAIConfig,
  startDate: string,
  endDate: string,
  userRemarks?: string,
  recentConversation?: ChatHistoryEntry[],
  context: 'nutrition' | 'exercise' | 'general' = 'nutrition',
  stream?: CoachStream
): Promise<string | null> {
  return runInsight(
    'getNutritionInsights',
    config,
    () =>
      getNutritionInsightsPrompt(startDate, endDate, config.language ?? DEFAULT_LANG, {
        context,
        provider: config.provider,
      }),
    { userMessage: remarksMessage(userRemarks), recent: recentConversation, stream }
  );
}

export const getNutritionInsights = withFailover(getNutritionInsightsJob);

async function generateMealPlanJob(
  config: CoachAIConfig,
  history: ChatHistoryEntry[],
  macroTargets?: { calories: number; protein: number; carbs: number; fat: number; fiber: number },
  context: 'nutrition' | 'exercise' | 'general' = 'nutrition'
): Promise<GenerateMealPlanResponse | null> {
  return userFacing('generateMealPlan', async () => {
    const lang = config.language ?? DEFAULT_LANG;
    const foundation = await foundationFoodsFor(config, 'estimate');
    const systemPrompt = await getGenerateMealPlanPrompt(
      lang,
      macroTargets,
      undefined,
      context,
      foundation
    );
    const userMessage = `${conversationTranscript(history)}\n\nGenerate the meal plan.`;
    const schema = schemaOfFunction(
      getGenerateMealPlanFunctions(foundation !== null, mealSchemaDialect(config))
    );
    const plan = await generatePlan<GenerateMealPlanResponse>(
      config,
      (followUp) =>
        generateStructured<GenerateMealPlanResponse>(config, {
          systemPrompt,
          userMessage,
          schema,
          schemaName: 'generateMealPlan',
          task: 'planning',
          followUp,
        }),
      (plan) => mealPlanFindings(plan, macroTargets)
    );

    return plan ? resolveFoundationRefsInMeals(plan, foundation) : null;
  });
}

export const generateMealPlan = withFailover(generateMealPlanJob, { cloud: true });

async function generateWorkoutPlanJob(
  config: CoachAIConfig,
  history: ChatHistoryEntry[],
  context: 'nutrition' | 'exercise' | 'general' = 'exercise'
): Promise<GenerateWorkoutPlanResponse | null> {
  return userFacing('generateWorkoutPlan', async () => {
    const lang = config.language ?? DEFAULT_LANG;
    const systemPrompt = await createWorkoutPlanPrompt(lang, undefined, context);
    const userMessage =
      history.length > 0
        ? `${conversationTranscript(history)}\n\n${i18n.t(
            'coach.aiInstructions.generateWorkoutPlanWithHistory',
            { lng: lang }
          )}`
        : i18n.t('coach.aiInstructions.generateWorkoutPlanDefault', { lng: lang });
    const schema = schemaOfFunction(getGenerateWorkoutPlanFunctions());

    return generatePlan<GenerateWorkoutPlanResponse>(
      config,
      (followUp) =>
        generateStructured<GenerateWorkoutPlanResponse>(config, {
          systemPrompt,
          userMessage,
          schema,
          schemaName: 'generateWorkoutPlan',
          task: 'planning',
          followUp,
        }),
      workoutPlanFindings
    );
  });
}

export const generateWorkoutPlan = withFailover(generateWorkoutPlanJob, { cloud: true });

async function calculateNextWorkoutVolumeJob(
  config: CoachAIConfig,
  workoutTitle: string,
  completedWorkoutData: any
): Promise<CalculateVolumeResponse | null> {
  return userFacing('calculateNextWorkoutVolume', async () => {
    const systemPrompt = await getCalculateNextWorkoutVolumePrompt(
      workoutTitle,
      config.language ?? DEFAULT_LANG
    );
    const userMessage =
      typeof completedWorkoutData === 'string'
        ? completedWorkoutData
        : JSON.stringify(completedWorkoutData ?? {}, null, 2);
    const schema = schemaOfFunction(getCalculateNextWorkoutVolumeFunctions());

    return generatePlan<CalculateVolumeResponse>(
      config,
      (followUp) =>
        generateStructured<CalculateVolumeResponse>(config, {
          systemPrompt,
          userMessage,
          schema,
          schemaName: 'calculateNextWorkoutVolume',
          task: 'planning',
          followUp,
        }),
      workoutVolumeFindings
    );
  });
}

export const calculateNextWorkoutVolume = withFailover(calculateNextWorkoutVolumeJob, {
  cloud: true,
});

async function getWorkoutInsightsJob(
  config: CoachAIConfig,
  workoutTitle: string
): Promise<string | null> {
  return runInsight('getWorkoutInsights', config, () =>
    getWorkoutInsightsPrompt(workoutTitle, config.language ?? DEFAULT_LANG, {
      provider: config.provider,
    })
  );
}

export const getWorkoutInsights = withFailover(getWorkoutInsightsJob);

async function getRecentWorkoutInsightsJob(
  config: CoachAIConfig,
  workoutLogId: string,
  stream?: CoachStream
): Promise<CoachReview | null> {
  return runReview(
    'getRecentWorkoutInsights',
    config,
    async () => ({
      prompt: await getRecentWorkoutInsightsPromptByLogId(
        workoutLogId,
        config.language ?? DEFAULT_LANG,
        { provider: config.provider }
      ),
      sources: [{ kind: 'profile' }, { kind: 'workout' }],
    }),
    { stream }
  );
}

export const getRecentWorkoutInsights = withFailover(getRecentWorkoutInsightsJob);

async function getRecentWorkoutsInsightsJob(
  config: CoachAIConfig,
  startDate: string,
  endDate: string,
  userRemarks?: string,
  recentConversation?: ChatHistoryEntry[],
  context: 'nutrition' | 'exercise' | 'general' = 'exercise',
  stream?: CoachStream
): Promise<string | null> {
  return runInsight(
    'getRecentWorkoutsInsights',
    config,
    () =>
      getRecentWorkoutsInsightsPrompt(startDate, endDate, config.language ?? DEFAULT_LANG, {
        context,
        provider: config.provider,
      }),
    { userMessage: remarksMessage(userRemarks), recent: recentConversation, stream }
  );
}

export const getRecentWorkoutsInsights = withFailover(getRecentWorkoutsInsightsJob);

async function getWorkoutVolumeInsightsJob(
  config: CoachAIConfig,
  workoutTitle: string
): Promise<string | null> {
  return runInsight('getWorkoutVolumeInsights', config, () =>
    getWorkoutVolumeInsightsPrompt(workoutTitle, config.language ?? DEFAULT_LANG, {
      provider: config.provider,
    })
  );
}

export const getWorkoutVolumeInsights = withFailover(getWorkoutVolumeInsightsJob);

async function extractWithConsensus<T>(
  config: CoachAIConfig,
  request: (followUp?: FollowUp) => Promise<T | null | undefined>
): Promise<T | null> {
  const level = await thinkingLevelFor(config);
  const samples = extractionSamples(level);
  const firstReadings = THINKING_PIPELINE[level].earlyExit
    ? Math.min(EXTRACTION_FIRST_READINGS, samples)
    : samples;
  let requested = firstReadings;
  let readings = await runSamples(config, firstReadings, () => request(), {
    onDroppedFailure: (error) => reportAiError(error, 'coachAI.extractionReading'),
  });

  const takeMoreReadings = async (): Promise<void> => {
    const count = samples - requested;
    requested = samples;
    try {
      readings = [
        ...readings,
        ...(await runSamples(config, count, () => request(), {
          onDroppedFailure: (error) => reportAiError(error, 'coachAI.extractionReading'),
        })),
      ];
    } catch (error) {
      if (error instanceof AiCancelledError) {
        throw error;
      }

      reportAiError(error, 'coachAI.extractionExtraReading');
    }
  };

  if (readings.length < 2 && requested < samples) {
    await takeMoreReadings();
  }

  if (readings.length <= 1) {
    return readings[0] ?? null;
  }

  let { value, disputed } = combineExtractions(readings);
  if (disputed.length === 0) {
    return value as T;
  }

  if (requested < samples) {
    await takeMoreReadings();
    ({ value, disputed } = combineExtractions(readings));
    if (disputed.length === 0) {
      return value as T;
    }
  }

  try {
    const arbiter = await request({
      instruction: getExtractionArbiterMessage(readings, disputed),
    });

    return arbiter == null ? (value as T) : (combineExtractions(readings, { arbiter }).value as T);
  } catch (error) {
    if (error instanceof AiCancelledError) {
      throw error;
    }

    reportAiError(error, 'coachAI.arbitrateExtraction');
    return value as T;
  }
}

export type LabelHint = {
  energyUnit: LabelEnergyUnitChoice;
  note: string;
  blocks?: OcrResult['blocks'];
};

const formatLabelNote = (note: string): string =>
  note.trim() ? `Note about this label: ${note.trim()}` : '';

async function readLabel(
  config: CoachAIConfig,
  energyUnit: LabelEnergyUnitChoice,
  label: LabelText,
  request: (schema: object, followUp?: FollowUp) => Promise<LabelReply | null | undefined>
): Promise<AiLabelProduct | null> {
  const dialect = mealSchemaDialect(config);
  const schema = schemaOfFunction(getEstimateMacrosFunctions(dialect));
  const estimate = await extractWithConsensus<MacroEstimate>(config, async (followUp) => {
    const reply = await request(schema, followUp);

    return reply && labelReplyToEstimate(reply, energyUnit, label.text);
  });

  if (!estimate) {
    return null;
  }

  return labelEstimateToProduct(
    isCloudDialect(dialect)
      ? estimate
      : { ...estimate, ...readPrintedLabel(label, estimate, energyUnit) }
  );
}

async function extractMacrosFromLabelPhotoJob(
  config: CoachAIConfig,
  base64Image: string,
  { energyUnit, note }: LabelHint
): Promise<AiLabelProduct | null> {
  return userFacing('extractMacrosFromLabelPhoto', async () => {
    const systemPrompt = await withCustomPrompts(getExtractMacrosFromLabelPrompt(energyUnit));
    const base64 = base64Image.replace(/^data:image\/\w+;base64,/, '');
    const mimeType = base64Image.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';

    return readLabel(config, energyUnit, { text: '', rows: '' }, (schema, followUp) =>
      generateWithImagesStructured<LabelReply>(config, {
        systemPrompt,
        images: [{ base64, mimeType }],
        schema,
        schemaName: 'estimateMacros',
        userMessageSuffix: formatLabelNote(note),
        followUp,
      })
    );
  });
}

export const extractMacrosFromLabelPhoto = withFailover(extractMacrosFromLabelPhotoJob, {
  vision: true,
});

async function extractMacrosFromLabelTextJob(
  config: CoachAIConfig,
  ocrText: string,
  { energyUnit, note, blocks }: LabelHint
): Promise<AiLabelProduct | null> {
  return userFacing('extractMacrosFromLabelText', async () => {
    const noteText = formatLabelNote(note);
    if (!ocrText.trim() && !noteText) {
      return null;
    }

    const systemPrompt = await withCustomPrompts(getExtractMacrosFromLabelTextPrompt(energyUnit));
    const userMessage = wrapUserContent(
      (ocrText.trim() || 'No text extracted from the label.') + (noteText ? `\n\n${noteText}` : '')
    );

    const label = { text: ocrText, rows: ocrRowsText({ blocks }) };

    return readLabel(config, energyUnit, label, (schema, followUp) =>
      generateStructured<LabelReply>(config, {
        systemPrompt,
        userMessage,
        schema,
        schemaName: 'estimateMacros',
        followUp,
      })
    );
  });
}

export const extractMacrosFromLabelText = withFailover(extractMacrosFromLabelTextJob);

async function parsePastWorkoutsJob(
  config: CoachAIConfig,
  userMessage: string,
  exerciseNames: string[]
): Promise<ParsedWorkout[] | null> {
  return userFacing('parsePastWorkouts', async () => {
    const lang = config.language ?? DEFAULT_LANG;
    const systemPrompt = await getParsePastWorkoutsPrompt(userMessage, exerciseNames, lang);
    const schema = schemaOfFunction(getParsePastWorkoutsFunctions());
    const parsed = await extractWithConsensus<{ pastWorkouts: ParsedWorkout[] }>(
      config,
      (followUp) =>
        generateStructured<{ pastWorkouts: ParsedWorkout[] }>(config, {
          systemPrompt,
          userMessage: i18n.t('coach.aiInstructions.parseWorkouts', { lng: lang }),
          schema,
          schemaName: 'parsePastWorkouts',
          followUp,
        })
    );

    return parsed?.pastWorkouts ?? null;
  });
}

export const parsePastWorkouts = withFailover(parsePastWorkoutsJob);

async function parseRetrospectiveNutritionJob(
  config: CoachAIConfig,
  userMessage: string,
  targetDate: string
): Promise<NutritionEntry[] | null> {
  return userFacing('parseRetrospectiveNutrition', async () => {
    const lang = config.language ?? DEFAULT_LANG;
    const systemPrompt = await getRetrospectiveNutritionPrompt(targetDate, userMessage, lang);
    const schema = schemaOfFunction(getParseRetrospectiveNutritionFunctions());
    const parsed = await extractWithConsensus<{ nutritionEntries: NutritionEntry[] }>(
      config,
      (followUp) =>
        generateStructured<{ nutritionEntries: NutritionEntry[] }>(config, {
          systemPrompt,
          userMessage: i18n.t('coach.aiInstructions.parseRetrospectiveNutrition', { lng: lang }),
          schema,
          schemaName: 'parseRetrospectiveNutrition',
          followUp,
        })
    );

    return parsed?.nutritionEntries ?? null;
  });
}

export const parseRetrospectiveNutrition = withFailover(parseRetrospectiveNutritionJob);

async function getDiaryCritiqueJob(
  config: CoachAIConfig,
  date: string,
  meal: DiaryScope | undefined,
  userRemarks?: string,
  stream?: CoachStream
): Promise<CoachReview | null> {
  return runReview(
    'getDiaryCritique',
    config,
    () =>
      getDiaryCritiquePrompt(date, meal, config.language ?? DEFAULT_LANG, {
        context: 'nutrition',
        provider: config.provider,
      }),
    { userMessage: remarksMessage(userRemarks), stream }
  );
}

export const getDiaryCritique = withFailover(getDiaryCritiqueJob);

async function getPeriodReviewJob(
  config: CoachAIConfig,
  startDate: string,
  endDate: string,
  areas: PeriodReviewAreas,
  context: 'nutrition' | 'exercise' | 'general',
  stream?: CoachStream
): Promise<CoachReview | null> {
  return runReview(
    'getPeriodReview',
    config,
    () =>
      getPeriodReviewPrompt(startDate, endDate, areas, config.language ?? DEFAULT_LANG, {
        context,
        provider: config.provider,
        policy: providerPolicyFor(config),
      }),
    { stream }
  );
}

export const getPeriodReview = withFailover(getPeriodReviewJob);
