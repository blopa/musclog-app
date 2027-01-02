import { FunctionDeclaration } from '@google/genai';
import { differenceInCalendarDays } from 'date-fns';
import OpenAI from 'openai';

import type { AiProviderKind } from '@/constants/ai';
import type { ResolvedCoachPersona } from '@/constants/coachPersonas';
import { SETTINGS } from '@/constants/settingDefinitions';
import type { LabelEnergyUnitChoice, Units } from '@/constants/settings';
import { getEnglishFoundationFoodText } from '@/data/foundationFoodCatalogue';
import { User } from '@/database/models';
import Food from '@/database/models/Food';
import WorkoutLog from '@/database/models/WorkoutLog';
import { AiCustomPromptService } from '@/database/services/AiCustomPromptService';
import { ExerciseService } from '@/database/services/ExerciseService';
import { ExerciseSuggestionService } from '@/database/services/ExerciseSuggestionService';
import { FoodService } from '@/database/services/FoodService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { DEFAULT_LANG } from '@/lang/lang';
import type { AssembledContext } from '@/services/coachContext/assemble';
import { getActiveCoachPersona } from '@/services/coachPersona';
import { loadCoachSnapshot } from '@/services/coachSnapshot';
import {
  getNutritionPeriodData,
  getWorkoutsPeriodJson,
  type NutritionPeriodData,
} from '@/services/periodPromptData';
import {
  buildWorkoutSummariesJson,
  buildWorkoutSummaryFromDetails,
} from '@/services/workoutSummaryJson';
import {
  type CoachContextSource,
  mergeCoachContextSources,
} from '@/utils/coachContext/contextSources';
import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import { prompts, promptText } from '@/utils/promptText';
import { promptUnit } from '@/utils/promptUnit';
import { coachRules } from '@/utils/rules/coach';

import { asBirthday } from './ageGate';
import { localDayStartMs, MS_PER_SOLAR_DAY, parseLocalCalendarDate } from './calendarDate';
import { formatMemoriesForPrompt } from './coachMemories';
import { buildCoachPersonaBlock } from './coachPersonaPrompt';
import {
  nutritionHistorySection,
  type PromptSection,
  recentWorkoutsSection,
  workoutHistorySection,
} from './coachPromptHistory';
import { formatDisplayWeightKg } from './formatDisplayWeight';
import {
  buildFoundationFoodList,
  FOUNDATION_FOODS_PROMPT_CAP,
  type FoundationFoodList,
} from './foundationFoodList';
import { describePromptBlocks } from './llmUsage';
import { promptLabel } from './promptLabel';
import { sanitizeUserInput } from './promptSanitizer';
import { kgToDisplay, storedWeightToKg } from './unitConversion';
import { getWeightUnit } from './units';
import { buildWorkoutPlanExerciseSection } from './workoutPlanPrompt';
import { isWorkingSet } from './workoutSetCompletion';

export type NutritionHistoryEntry = {
  log: {
    date?: number;
    type?: string;
  };
  food: Food | null;
  nutrients: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    alcohol: number;
  };
  gramWeight: number;
  displayName: string;
};

export const getActiveCustomPrompts = async (
  context?: 'nutrition' | 'exercise' | 'general'
): Promise<string> => {
  try {
    const activePrompts = await AiCustomPromptService.getActivePrompts(context, 'system');
    if (activePrompts.length === 0) {
      return '';
    }

    return activePrompts.map((p) => p.content).join('\n\n');
  } catch (error) {
    console.error('[prompts] Error fetching active custom prompts:', error);
    return '';
  }
};

export const withCustomPrompts = async (basePrompt: string): Promise<string> => {
  const customPrompts = await getActiveCustomPrompts();

  return customPrompts ? `${basePrompt}\n\n${customPrompts}` : basePrompt;
};

export const getActiveMemories = async (
  context: 'nutrition' | 'exercise' | 'general',
  provider?: string
): Promise<string> => {
  if (provider === 'on-device') {
    return '';
  }

  try {
    const memories = await AiCustomPromptService.getMemoriesForPrompt();
    return formatMemoriesForPrompt(
      memories.map((m) => ({ content: m.content, createdAt: m.createdAt }))
    );
  } catch (error) {
    console.error('[prompts] Error fetching active memories:', error);
    return '';
  }
};

export const getBaseSystemPrompt = async (
  language: string = DEFAULT_LANG,
  context?: 'nutrition' | 'exercise' | 'general',
  provider?: AiProviderKind,
  persona?: ResolvedCoachPersona,
  loaded: { memories?: string } = {}
): Promise<string> => {
  const customPrompts = await getActiveCustomPrompts(context);
  const memories = loaded.memories ?? (context ? await getActiveMemories(context, provider) : '');

  let finalPrompt = promptText(prompts.chat.baseSystem, {
    tone: persona ? prompts.chat.tone.persona : prompts.chat.tone.default,
    language,
  }).trim();

  if (persona) {
    finalPrompt += `\n\n${buildCoachPersonaBlock(persona)}`;
  }

  if (customPrompts) {
    finalPrompt += `\n\n${customPrompts}`;
  }

  if (memories) {
    finalPrompt += `\n\n${memories}`;
  }

  return finalPrompt;
};

export type InsightPromptOptions = {
  eatingPhase?: string;
  context?: 'nutrition' | 'exercise' | 'general';
  provider?: AiProviderKind;
};

const getIntuitiveEatingRule = async (): Promise<string | null> =>
  (await SettingsService.get(SETTINGS.intuitiveEatingMode))
    ? prompts.chat.intuitiveEatingRule
    : null;

export const getPersonaSystemPrompt = async (
  language: string = DEFAULT_LANG,
  context?: 'nutrition' | 'exercise' | 'general',
  provider?: AiProviderKind
): Promise<string> => {
  const [base, intuitiveRule] = await Promise.all([
    getActiveCoachPersona(provider).then((persona) =>
      getBaseSystemPrompt(language, context, provider, persona)
    ),
    getIntuitiveEatingRule(),
  ]);

  return intuitiveRule ? `${base}\n\n${intuitiveRule}` : base;
};

export const isSmallModel = (provider?: string): boolean => {
  if (!provider) {
    return false;
  }

  const smallModels = ['llama-3.1-8b', 'llama-3-8b', 'on-device', 'apple-intelligence'];
  return smallModels.some((model) => provider.toLowerCase().includes(model));
};

export const isGeminiProvider = (provider?: string): boolean => {
  if (!provider) {
    return false;
  }

  return provider.toLowerCase().includes('gemini');
};

export const getAppleIntelligenceContext = async (
  workoutHistory: WorkoutLog[],
  nutritionHistory: NutritionHistoryEntry[],
  locale: string = DEFAULT_LANG
): Promise<string> => {
  let context = `${prompts.chat.smallModel.workoutsHeading}\n`;

  const units = await SettingsService.get(SETTINGS.units);

  if (workoutHistory.length > 0) {
    const summaries: string[] = [];
    for (const log of workoutHistory) {
      const summary = await getMinimalWorkoutSummary(log.id, units, locale);
      if (summary) {
        summaries.push(`- ${summary}`);
      }
    }

    context += summaries.join('\n');
  } else {
    context += prompts.chat.smallModel.noWorkouts;
  }

  if (nutritionHistory.length > 0) {
    context += `\n\n${prompts.chat.smallModel.mealsHeading}\n`;
    const nutritionSummary = nutritionHistory
      .map((n, i) => {
        const date = n.log.date
          ? new Date(n.log.date).toLocaleDateString(locale)
          : prompts.chat.smallModel.recentDate;
        return `${i + 1}. ${date}: ${n.displayName || prompts.chat.smallModel.mealLogged}`;
      })
      .join('\n');
    context += nutritionSummary;
  }

  return context;
};

export const getUserDetailsPrompt = async (
  user: User | null,
  eatingPhase?: string
): Promise<string> => {
  const parts: string[] = [];

  if (eatingPhase) {
    parts.push(
      promptText(prompts.userProfile.eatingPhase, {
        eatingPhase: promptLabel(prompts.userProfile.eatingPhaseLabels, eatingPhase),
      })
    );
  }

  const birthday = asBirthday(user?.dateOfBirth);
  if (birthday) {
    const birthDate = new Date(birthday);
    const age = Math.floor((Date.now() - birthDate.getTime()) / (365.25 * MS_PER_SOLAR_DAY));
    if (age > 0) {
      parts.push(promptText(prompts.userProfile.age, { age }));
    }
  }

  if (user?.gender) {
    parts.push(promptLabel(prompts.userProfile.genderLabels, user.gender));
  }

  if (user?.fitnessGoal) {
    const fitnessGoalLabels: Record<string, string> = prompts.userProfile.fitnessGoalLabels;
    parts.push(
      promptText(prompts.userProfile.fitnessGoal, {
        fitnessGoal: fitnessGoalLabels[user.fitnessGoal] ?? user.fitnessGoal,
      })
    );
  }

  if (user?.activityLevel) {
    const activityLevelLabels: Record<number, string> = prompts.userProfile.activityLevelLabels;
    parts.push(
      promptText(prompts.userProfile.activityLevel, {
        activityLevel: activityLevelLabels[user.activityLevel] ?? user.activityLevel,
      })
    );
  }

  if (user?.liftingExperience) {
    const liftingExperienceLabels: Record<string, string> =
      prompts.userProfile.liftingExperienceLabels;
    parts.push(
      promptText(prompts.userProfile.liftingExperience, {
        liftingExperience:
          liftingExperienceLabels[user.liftingExperience] ?? user.liftingExperience,
      })
    );
  }

  const units = await SettingsService.get(SETTINGS.units);
  const weightUnit = promptUnit(getWeightUnit(units));

  try {
    const [latestWeight, latestBodyFat] = await Promise.all([
      UserMetricService.getLatest('weight'),
      UserMetricService.getLatest('body_fat'),
    ]);

    if (latestWeight) {
      const { value, unit: storedUnit = 'kg' } = await latestWeight.getDecrypted();
      const weightKg = storedWeightToKg(value, storedUnit);
      const displayWeight = kgToDisplay(weightKg, units);
      const displayValue = Math.round(displayWeight);
      parts.push(
        promptText(prompts.userProfile.currentWeight, { weight: displayValue, unit: weightUnit })
      );
    }

    if (latestBodyFat) {
      const { value } = await latestBodyFat.getDecrypted();
      parts.push(promptText(prompts.userProfile.bodyFat, { bodyFat: Math.round(value) }));
    }
  } catch (error) {
    console.warn('[prompts] Error decrypting user metrics:', error);
  }

  return parts.length > 0
    ? promptText(prompts.userProfile.sentence, { details: parts.join(', ') })
    : '';
};

export const getMinimalUserStats = async (user: User | null): Promise<string> => {
  if (!user) {
    return '';
  }

  const units = await SettingsService.get(SETTINGS.units);
  const weightUnit = promptUnit(getWeightUnit(units));
  const parts: string[] = [];

  if (user.gender) {
    parts.push(promptLabel(prompts.userProfile.genderLabels, user.gender));
  }

  try {
    const [latestWeight, latestBodyFat] = await Promise.all([
      UserMetricService.getLatest('weight'),
      UserMetricService.getLatest('body_fat'),
    ]);

    if (latestWeight) {
      const { value, unit: storedUnit = 'kg' } = await latestWeight.getDecrypted();
      const weightKg = storedWeightToKg(value, storedUnit);
      const displayWeight = kgToDisplay(weightKg, units);
      parts.push(`${Math.round(displayWeight)}${weightUnit}`);
    }

    if (latestBodyFat) {
      const { value } = await latestBodyFat.getDecrypted();
      parts.push(promptText(prompts.userProfile.minimalBodyFat, { bodyFat: Math.round(value) }));
    }
  } catch (error) {}

  if (user.fitnessGoal) {
    parts.push(promptLabel(prompts.userProfile.fitnessGoalLabels, user.fitnessGoal));
  }

  return parts.join(', ');
};

export const getMinimalWorkoutSummary = async (
  workoutLogId: string,
  units?: Units,
  locale: string = DEFAULT_LANG
): Promise<string> => {
  try {
    const details = await WorkoutService.getWorkoutWithDetails(workoutLogId);
    const { workoutLog, sets } = details;
    const loggedSets = sets.filter(isWorkingSet);
    const exerciseCount = new Set(loggedSets.map((set) => set.exerciseId).filter(Boolean)).size;
    const setCount = loggedSets.length;

    const resolvedUnits = units ?? (await SettingsService.get(SETTINGS.units));
    const totalVolumeKg = workoutLog.totalVolume ?? 0;
    const totalVolumeStr = `${formatDisplayWeightKg(locale, resolvedUnits, totalVolumeKg)} ${promptUnit(resolvedUnits === 'imperial' ? 'lbs' : 'kg')}`;

    return promptText(prompts.userProfile.workoutSummary, {
      workoutName: workoutLog.workoutName,
      date: new Date(workoutLog.startedAt).toLocaleDateString(locale),
      volume: totalVolumeStr,
      exerciseCount,
      setCount,
    });
  } catch (error) {
    return '';
  }
};

export const getMinimalSystemPrompt = async (
  user: User | null,
  language: string = DEFAULT_LANG,
  context: 'nutrition' | 'exercise' | 'general' = 'general',
  coachName: string = 'Loggy',
  { limitsToData = false }: { limitsToData?: boolean } = {}
): Promise<string> => {
  const userStats = await getMinimalUserStats(user);

  const { onDevice } = prompts.chat;

  return [
    promptText(onDevice.identity, { coachName }),
    onDevice.userNote,
    ...(userStats ? [promptText(onDevice.aboutThem, { userStats })] : []),
    '',
    onDevice.replyHeading,
    promptText(onDevice.replyLanguage, { language }),
    promptText(onDevice.replyFocus, { focus: onDevice.focus[context] }),
    promptText(onDevice.replyStyle),
    ...(limitsToData && coachRules.prompt.cantSeeRule ? [onDevice.cantSeeRule] : []),
    onDevice.healthRule,
  ].join('\n');
};

export const getOnDeviceIdentityReminder = (
  coachName: string = 'Loggy',
  options: { painMentioned?: boolean } = {}
): string =>
  promptText(
    options.painMentioned
      ? prompts.chat.onDevice.identityReminderPain
      : prompts.chat.onDevice.identityReminder,
    { coachName }
  );

const RECENT_WORKOUTS_IN_CHAT_PROMPT = 4;

export const getChatReplyRules = (): string => promptText(prompts.chat.replyRules);

export type ChatPrompt = { text: string; sources: CoachContextSource[] };

type DataLines = { lines: string[]; sources: CoachContextSource[] };

function routedDataLines(routed: Exclude<AssembledContext, { kind: 'fallback' }>): DataLines {
  return routed.kind === 'routed' && routed.text
    ? { lines: [routed.text], sources: routed.sources }
    : { lines: [], sources: [] };
}

async function smallModelFallbackLines(
  context: 'nutrition' | 'exercise' | 'general',
  language: string
): Promise<DataLines> {
  const recentLogs = await WorkoutService.getWorkoutHistory(undefined, 4);
  const nutritionLogs =
    context === 'nutrition' ? await NutritionService.getRecentNutritionLogs(7) : [];
  const snapshot = await loadCoachSnapshot();

  return {
    lines: [
      await getAppleIntelligenceContext(recentLogs, nutritionLogs, language),
      ...(snapshot ? [snapshot] : []),
    ],
    sources: [
      ...(recentLogs.length > 0
        ? [{ kind: 'recentWorkouts', count: recentLogs.length } as const]
        : []),
      ...(nutritionLogs.length > 0
        ? [{ kind: 'foodEntries', count: nutritionLogs.length } as const]
        : []),
      ...(snapshot ? [{ kind: 'today' } as const] : []),
    ],
  };
}

export const getChatMessagePromptContent = async (
  language: string = DEFAULT_LANG,
  eatingPhase?: string,
  context: 'nutrition' | 'exercise' | 'general' = 'general',
  provider?: AiProviderKind,
  options: {
    excludeWorkoutLogIds?: readonly string[];
    painMentioned?: boolean;
    routed?: AssembledContext;
  } = {}
): Promise<ChatPrompt> => {
  const user = await UserService.getCurrentUser();

  if (provider === 'on-device' || isSmallModel(provider)) {
    const coachName = (await getActiveCoachPersona(provider)).promptName;
    const routed = options.routed?.kind === 'fallback' ? undefined : options.routed;
    const data = routed
      ? routedDataLines(routed)
      : await smallModelFallbackLines(context, language);
    const intuitiveRule = await getIntuitiveEatingRule();

    return {
      text: [
        await getMinimalSystemPrompt(user, language, context, coachName, {
          limitsToData: routed !== undefined,
        }),
        ...(intuitiveRule ? [`- ${intuitiveRule}`] : []),
        '',
        prompts.chat.appData.heading,
        promptText(prompts.chat.appData.today, { today: coachDayLabel(new Date()) }),
        ...data.lines,
        '',
        getOnDeviceIdentityReminder(coachName, { painMentioned: options.painMentioned }),
      ].join('\n'),
      sources: mergeCoachContextSources(user ? [{ kind: 'profile' }] : [], data.sources),
    };
  }

  const eatingPhaseResolved =
    eatingPhase ?? (await NutritionGoalService.getCurrent())?.eatingPhase ?? undefined;
  const userDetails = await getUserDetailsPrompt(user, eatingPhaseResolved);
  const persona = await getActiveCoachPersona(provider);

  const contextSections = userDetails
    ? [promptText(prompts.chat.appData.userDetails, { userDetails })]
    : [];
  const sources: CoachContextSource[] = [{ kind: 'profile' }];
  const addSection = (section: PromptSection | null) => {
    if (!section) {
      return;
    }

    contextSections.push(section.text);
    sources.push(...section.sources);
  };

  const snapshot = await loadCoachSnapshot();
  if (snapshot) {
    addSection({ text: snapshot, sources: [{ kind: 'today' }] });
  }

  const workoutHistory = context === 'exercise' ? await workoutHistorySection() : null;
  if (!workoutHistory) {
    addSection(
      await recentWorkoutsSection(RECENT_WORKOUTS_IN_CHAT_PROMPT, options.excludeWorkoutLogIds)
    );
  }

  if (context === 'nutrition') {
    addSection(await nutritionHistorySection());
  }

  addSection(workoutHistory);

  if (options.routed?.kind === 'routed' && options.routed.text) {
    addSection({
      text: promptText(prompts.chat.appData.aboutQuestion, { data: options.routed.text }),
      sources: options.routed.sources,
    });
  }

  const memories = await getActiveMemories(context, provider);
  if (memories) {
    sources.push({ kind: 'memories' });
  }

  const base = await getBaseSystemPrompt(language, context, provider, persona, { memories });
  const intuitiveRule = await getIntuitiveEatingRule();
  const chatRules = intuitiveRule
    ? `${getChatReplyRules()}\n\n${intuitiveRule}`
    : getChatReplyRules();

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log(
      '[coachPrompt]',
      describePromptBlocks([
        { name: 'rules', text: base },
        { name: 'replyFormat', text: chatRules },
        ...contextSections.map((text, index) => ({ name: `data${index + 1}`, text })),
      ])
    );
  }

  const text = isGeminiProvider(provider)
    ? [...contextSections, '', base, chatRules].join('\n\n')
    : [base, chatRules, ...contextSections].join('\n\n');

  return { text, sources: mergeCoachContextSources(sources) };
};

export const createWorkoutPlanPrompt = async (
  language: string = DEFAULT_LANG,
  eatingPhase?: string,
  context?: 'nutrition' | 'exercise' | 'general'
): Promise<string> => {
  const user = await UserService.getCurrentUser();
  const eatingPhaseResolved =
    eatingPhase ?? (await NutritionGoalService.getCurrent())?.eatingPhase ?? undefined;
  const userDetails = await getUserDetailsPrompt(user, eatingPhaseResolved);

  let exerciseSection = buildWorkoutPlanExerciseSection({ exercises: [] });
  try {
    const {
      exercises,
      disliked,
      context: suggestionContext,
    } = await ExerciseSuggestionService.getSuggestibleExercises();
    exerciseSection = buildWorkoutPlanExerciseSection({
      exercises,
      dislikedNames: disliked.map((exercise) => exercise.name),
      gym: suggestionContext.gym,
    });
  } catch (error) {
    console.error('Error fetching exercises for workout plan prompt:', error);
  }

  return [
    await getBaseSystemPrompt(language, context),
    promptText(prompts.workouts.plan),
    ...exerciseSection,
    ...(userDetails ? [userDetails] : []),
  ].join('\n');
};

export function nutritionPeriodLines(
  { metricsJson, daysJson }: NutritionPeriodData,
  intuitiveEatingMode: boolean
): string[] {
  return [
    prompts.insights.nutrition.metricsHeading,
    '```json',
    metricsJson,
    '```',
    intuitiveEatingMode
      ? prompts.insights.nutrition.daysHeadingIntuitive
      : prompts.insights.nutrition.daysHeading,
    '```json',
    daysJson,
    '```',
  ];
}

export const getNutritionInsightsPrompt = async (
  startDate: string,
  endDate: string,
  language: string = DEFAULT_LANG,
  { eatingPhase, context, provider }: InsightPromptOptions = {}
): Promise<string> => {
  const [user, intuitiveEatingMode] = await Promise.all([
    UserService.getCurrentUser(),
    SettingsService.get(SETTINGS.intuitiveEatingMode),
  ]);
  const eatingPhaseResolved =
    eatingPhase ?? (await NutritionGoalService.getCurrent())?.eatingPhase ?? undefined;
  const userDetails = await getUserDetailsPrompt(user, eatingPhaseResolved);

  const startDateObj = parseLocalCalendarDate(startDate);
  const endDateObj = parseLocalCalendarDate(endDate);

  const periodData = await getNutritionPeriodData(startDate, endDate, intuitiveEatingMode);

  const diffInDays = Math.max(
    0,
    differenceInCalendarDays(localDayStartMs(endDateObj), localDayStartMs(startDateObj))
  );

  const instruction = promptText(
    intuitiveEatingMode
      ? prompts.insights.nutrition.instructionIntuitive
      : prompts.insights.nutrition.instruction,
    { days: diffInDays }
  );

  return [
    await getPersonaSystemPrompt(language, context, provider),
    instruction,
    ...(userDetails ? [userDetails] : []),
    ...nutritionPeriodLines(periodData, intuitiveEatingMode),
  ].join('\n');
};

export const getRecentWorkoutsInsightsPrompt = async (
  startDate: string,
  endDate: string,
  language: string = DEFAULT_LANG,
  { eatingPhase, context, provider }: InsightPromptOptions = {}
): Promise<string> => {
  const user = await UserService.getCurrentUser();
  const eatingPhaseResolved =
    eatingPhase ?? (await NutritionGoalService.getCurrent())?.eatingPhase ?? undefined;
  const userDetails = await getUserDetailsPrompt(user, eatingPhaseResolved);

  const { workoutsJson } = await getWorkoutsPeriodJson(startDate, endDate, language);

  const diffInDays = Math.max(
    0,
    differenceInCalendarDays(
      localDayStartMs(parseLocalCalendarDate(endDate)),
      localDayStartMs(parseLocalCalendarDate(startDate))
    )
  );

  return [
    await getPersonaSystemPrompt(language, context, provider),
    promptText(prompts.insights.recentWorkouts.instruction, { days: diffInDays }),
    ...(userDetails ? [userDetails] : []),
    prompts.insights.recentWorkouts.heading,
    '```json',
    workoutsJson,
    '```',
  ].join('\n');
};

export const getCalculateNextWorkoutVolumePrompt = async (
  workoutTitle: string,
  language: string = DEFAULT_LANG,
  eatingPhase?: string
): Promise<string> => {
  const user = await UserService.getCurrentUser();
  const eatingPhaseResolved =
    eatingPhase ?? (await NutritionGoalService.getCurrent())?.eatingPhase ?? undefined;
  const userDetails = await getUserDetailsPrompt(user, eatingPhaseResolved);

  let pastOccurrencesJson = '[]';
  try {
    const units = await SettingsService.get(SETTINGS.units);
    const logs = await WorkoutService.getWorkoutLogsByWorkoutName(workoutTitle);
    pastOccurrencesJson = await buildWorkoutSummariesJson(logs, units, language);
  } catch (error) {
    console.error('Error fetching past occurrences for volume prompt:', error);
  }

  return [
    await getBaseSystemPrompt(language),
    promptText(prompts.workouts.nextVolume.task, { workoutTitle }),
    ...(userDetails ? [userDetails] : []),
    prompts.workouts.nextVolume.historyHeading,
    '```json',
    pastOccurrencesJson,
    '```',
  ].join('\n');
};

export const getWorkoutInsightsPrompt = async (
  workoutTitle: string,
  language: string = DEFAULT_LANG,
  { eatingPhase, provider }: Pick<InsightPromptOptions, 'eatingPhase' | 'provider'> = {}
): Promise<string> => {
  const user = await UserService.getCurrentUser();
  const eatingPhaseResolved =
    eatingPhase ?? (await NutritionGoalService.getCurrent())?.eatingPhase ?? undefined;
  const userDetails = await getUserDetailsPrompt(user, eatingPhaseResolved);

  let workoutJson = '{}';
  try {
    const template = await WorkoutTemplateService.getTemplateByName(workoutTitle);
    if (template) {
      const {
        template: t,
        templateExercises,
        sets,
      } = await WorkoutTemplateService.getTemplateWithDetails(template.id);
      const exerciseIds = [...new Set(templateExercises.map((te) => te.exerciseId))];
      const exercises =
        exerciseIds.length > 0
          ? await ExerciseService.getAllExercises().then((all) =>
              all.filter((e) => exerciseIds.includes(e.id))
            )
          : [];
      const exerciseMap = new Map(exercises.map((e) => [e.id, e]));
      const setsByTe = new Map<string, typeof sets>();
      for (const s of sets) {
        if (!setsByTe.has(s.templateExerciseId)) {
          setsByTe.set(s.templateExerciseId, []);
        }

        setsByTe.get(s.templateExerciseId)!.push(s);
      }

      const exercisesForJson = templateExercises.map((te) => {
        const exercise = exerciseMap.get(te.exerciseId);
        const setList = setsByTe.get(te.id) ?? [];
        return {
          name: exercise?.name ?? prompts.insights.workout.unknownExercise,
          muscleGroup: exercise?.muscleGroup,
          sets: setList.length,
          targetReps: setList.map((s) => s.targetReps),
          targetWeight: setList.map((s) => s.targetWeight),
        };
      });
      workoutJson = JSON.stringify(
        {
          name: t.name,
          description: t.description,
          exercises: exercisesForJson,
        },
        null,
        2
      );
    }
  } catch (error) {
    console.error('Error fetching workout template for insights prompt:', error);
  }

  return [
    await getPersonaSystemPrompt(language, undefined, provider),
    promptText(prompts.insights.workout.instruction, { workoutTitle }),
    ...(userDetails ? [userDetails] : []),
    prompts.insights.workout.heading,
    '```json',
    workoutJson,
    '```',
  ].join('\n');
};

export const getRecentWorkoutInsightsPrompt = async (
  workoutTitle: string,
  language: string = DEFAULT_LANG,
  workoutJson?: string,
  { eatingPhase, provider }: Pick<InsightPromptOptions, 'eatingPhase' | 'provider'> = {}
): Promise<string> => {
  const user = await UserService.getCurrentUser();
  const eatingPhaseResolved =
    eatingPhase ?? (await NutritionGoalService.getCurrent())?.eatingPhase ?? undefined;
  const userDetails = await getUserDetailsPrompt(user, eatingPhaseResolved);

  const resolvedJson = workoutJson ?? '{}';

  return [
    await getPersonaSystemPrompt(language, undefined, provider),
    promptText(prompts.insights.recentWorkout.instruction, { workoutTitle }),
    ...(userDetails ? [userDetails] : []),
    prompts.insights.recentWorkout.heading,
    '```json',
    resolvedJson,
    '```',
  ].join('\n');
};

export const getRecentWorkoutInsightsPromptByLogId = async (
  workoutLogId: string,
  language: string = DEFAULT_LANG,
  options: Pick<InsightPromptOptions, 'eatingPhase' | 'provider'> = {}
): Promise<string> => {
  const details = await WorkoutService.getWorkoutWithDetails(workoutLogId);
  const units = await SettingsService.get(SETTINGS.units);
  const workoutJson = buildWorkoutSummaryFromDetails(details, units, language);
  return getRecentWorkoutInsightsPrompt(
    details.workoutLog.workoutName,
    language,
    workoutJson,
    options
  );
};

export const getWorkoutVolumeInsightsPrompt = async (
  workoutTitle: string,
  language: string = DEFAULT_LANG,
  { eatingPhase, provider }: Pick<InsightPromptOptions, 'eatingPhase' | 'provider'> = {}
): Promise<string> => {
  const user = await UserService.getCurrentUser();
  const eatingPhaseResolved =
    eatingPhase ?? (await NutritionGoalService.getCurrent())?.eatingPhase ?? undefined;
  const userDetails = await getUserDetailsPrompt(user, eatingPhaseResolved);

  let historyJson = '[]';
  try {
    const units = await SettingsService.get(SETTINGS.units);
    const logs = await WorkoutService.getWorkoutLogsByWorkoutName(workoutTitle);
    historyJson = await buildWorkoutSummariesJson(logs, units, language);
  } catch (error) {
    console.error('Error fetching workout volume history for prompt:', error);
  }

  return [
    await getPersonaSystemPrompt(language, undefined, provider),
    promptText(prompts.insights.volume.instruction, { workoutTitle }),
    ...(userDetails ? [userDetails] : []),
    prompts.insights.volume.heading,
    '```json',
    historyJson,
    '```',
  ].join('\n');
};

export const getParsePastWorkoutsPrompt = async (
  userMessage: string,
  exerciseNames: string[],
  language: string = DEFAULT_LANG
): Promise<string> => {
  const sanitizedUserMessage = sanitizeUserInput(userMessage);

  return [
    await getBaseSystemPrompt(language),
    promptText(prompts.workouts.parsePast, { exerciseNames: exerciseNames.join(', ') }),
    sanitizedUserMessage,
  ].join('\n');
};

export type FoundationFoodsPrompt = {
  text: string;
  idByRef: FoundationFoodList['idByRef'];
  count: number;
};

export type FoundationFoodsPromptStyle = 'estimate' | 'recipe';

export const getFoundationFoodsPrompt = async (
  style: FoundationFoodsPromptStyle = 'estimate'
): Promise<FoundationFoodsPrompt | null> => {
  try {
    const foods = await FoodService.getFoundationFoodsSorted(FOUNDATION_FOODS_PROMPT_CAP);
    const list = buildFoundationFoodList(
      foods.map((food) => ({ id: food.id, name: getEnglishFoundationFoodText(food).name }))
    );
    if (!list) {
      return null;
    }

    const lines = [
      prompts.foods.foundationFoods.matchRule,
      promptText(prompts.foods.foundationFoods[style]),
    ];

    return {
      text: [...lines, '```', list.listing, '```'].join('\n'),
      idByRef: list.idByRef,
      count: list.count,
    };
  } catch (error) {
    console.error('[prompts] Error fetching foundation foods:', error);
    return null;
  }
};

export const getRecipeExtractionPrompt = async (
  foundationFoods: FoundationFoodsPrompt | null = null,
  language?: string
): Promise<string> => {
  const foundationPrompt = foundationFoods?.text ?? '';
  const sections = [promptText(prompts.foods.recipeExtraction.intro)];

  if (foundationPrompt) {
    sections.push(foundationPrompt);
  }

  sections.push(getEnglishNamePromptNote());

  if (language) {
    sections.push(promptText(prompts.foods.responseLanguage, { language }));
  }

  sections.push(prompts.foods.recipeExtraction.closing);

  return sections.join('\n');
};

export const getMissingIngredientsMacrosPrompt = (
  mealName: string,
  knownIngredients: {
    name: string;
    grams: number;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber?: number;
  }[],
  newIngredients: { name: string; grams: number }[]
): string => {
  const sections = [
    promptText(prompts.foods.missingIngredients.knownIntro, { mealName }),
    '```json',
    JSON.stringify(
      knownIngredients.map(({ name, grams, kcal, protein, carbs, fat, fiber }) => ({
        name,
        grams,
        kcal,
        protein,
        carbs,
        fat,
        fiber,
      })),
      null,
      2
    ),
    '```',
    '',
    prompts.foods.missingIngredients.newHeading,
    '```json',
    JSON.stringify(newIngredients, null, 2),
    '```',
    '',
    prompts.foods.macroCalorieNote,
    prompts.foods.missingIngredients.closing,
  ];
  return sections.join('\n');
};

export const getGenerateMealPlanPrompt = async (
  language: string = DEFAULT_LANG,
  macroTargets?: { calories: number; protein: number; carbs: number; fat: number; fiber: number },
  eatingPhase?: string,
  context?: 'nutrition' | 'exercise' | 'general',
  foundationFoods: FoundationFoodsPrompt | null = null
): Promise<string> => {
  const user = await UserService.getCurrentUser();
  const eatingPhaseResolved =
    eatingPhase ?? (await NutritionGoalService.getCurrent())?.eatingPhase ?? undefined;
  const userDetails = await getUserDetailsPrompt(user, eatingPhaseResolved);
  const foundationPrompt = foundationFoods?.text ?? '';

  const macroContext = macroTargets
    ? promptText(prompts.foods.mealPlan.macroTargets, {
        calories: macroTargets.calories,
        protein: macroTargets.protein,
        carbs: macroTargets.carbs,
        fat: macroTargets.fat,
        fiber: macroTargets.fiber,
      })
    : '';

  return [
    await getBaseSystemPrompt(language, context),
    promptText(prompts.foods.mealPlan.intro),
    macroContext,
    ...(userDetails ? [userDetails] : []),
    foundationPrompt,
    promptText(prompts.foods.responseLanguage, { language }),
  ]
    .filter(Boolean)
    .join('\n');
};

export const getMealAnalysisPrompt = async (
  foundationFoods: FoundationFoodsPrompt | null = null,
  language?: string
): Promise<string> => {
  const foundationPrompt = foundationFoods?.text ?? '';
  const sections = [promptText(prompts.foods.mealAnalysis.intro)];

  if (foundationPrompt) {
    sections.push(foundationPrompt);
  }

  sections.push(getEnglishNamePromptNote(), prompts.foods.macroCalorieNote);

  if (language) {
    sections.push(promptText(prompts.foods.responseLanguage, { language }));
  }

  sections.push(prompts.foods.mealAnalysis.closing);

  return sections.join('\n');
};

const getLabelEnergyInstruction = (energyUnit: LabelEnergyUnitChoice): string => {
  const { automatic, kcal, kj } = prompts.labels.energyToCopy;
  const energyToCopy: Record<LabelEnergyUnitChoice, string> = { '': automatic, kcal, kj };

  return promptText(prompts.labels.energyInstruction, { energy: energyToCopy[energyUnit] });
};

export const getExtractMacrosFromLabelPrompt = (energyUnit: LabelEnergyUnitChoice): string => {
  return [
    prompts.labels.expert,
    promptText(prompts.labels.image.intro),
    getLabelEnergyInstruction(energyUnit),
    promptText(prompts.labels.image.closing),
  ].join('\n');
};

export const getExtractMacrosFromLabelTextPrompt = (energyUnit: LabelEnergyUnitChoice): string => {
  return [
    prompts.labels.expert,
    prompts.labels.text.intro,
    getLabelEnergyInstruction(energyUnit),
    promptText(prompts.labels.text.closing),
  ].join('\n');
};

export const getGenerateWorkoutPlanFunctions = ():
  FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  return [
    {
      name: 'generateWorkoutPlan',
      description: prompts.workouts.functions.generateWorkoutPlan.description,
      parameters: {
        type: 'object',
        properties: {
          planTitle: {
            type: 'string',
            description: prompts.workouts.functions.generateWorkoutPlan.fields.planTitle,
          },
          description: {
            type: 'string',
            description: prompts.workouts.functions.generateWorkoutPlan.fields.description,
          },
          workoutPlan: {
            type: 'array',
            description: prompts.workouts.functions.generateWorkoutPlan.fields.workoutPlan,
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                title: {
                  type: 'string',
                  description: prompts.workouts.functions.generateWorkoutPlan.fields.title,
                },
                description: {
                  type: 'string',
                  description:
                    prompts.workouts.functions.generateWorkoutPlan.fields.workoutDescription,
                },
                recurringOnWeekDay: {
                  type: 'string',
                  description:
                    prompts.workouts.functions.generateWorkoutPlan.fields.recurringOnWeekDay,
                },
                exercises: {
                  type: 'array',
                  description: prompts.workouts.functions.generateWorkoutPlan.fields.exercises,
                  minItems: 1,
                  items: {
                    type: 'object',
                    properties: {
                      exerciseId: {
                        type: 'string',
                        description:
                          prompts.workouts.functions.generateWorkoutPlan.fields.exerciseId,
                      },
                      reps: {
                        type: 'number',
                        description: prompts.workouts.functions.generateWorkoutPlan.fields.reps,
                      },
                      sets: {
                        type: 'number',
                        description: prompts.workouts.functions.generateWorkoutPlan.fields.sets,
                      },
                      oneRepMaxPercentage: {
                        type: 'number',
                        description:
                          prompts.workouts.functions.generateWorkoutPlan.fields.oneRepMaxPercentage,
                      },
                    },
                    required: ['exerciseId', 'reps', 'sets', 'oneRepMaxPercentage'],
                  },
                },
              },
              required: ['title', 'description', 'recurringOnWeekDay', 'exercises'],
            },
          },
        },
        required: ['planTitle', 'workoutPlan', 'description'],
      },
    },
  ];
};

export const getCalculateNextWorkoutVolumeFunctions = ():
  FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  return [
    {
      name: 'calculateNextWorkoutVolume',
      description: prompts.workouts.functions.calculateNextWorkoutVolume.description,
      parameters: {
        type: 'object',
        properties: {
          messageToUser: {
            type: 'string',
            description: promptText(
              prompts.workouts.functions.calculateNextWorkoutVolume.fields.messageToUser,
              {
                concise: prompts.chat.beConcise,
              }
            ),
          },
          workoutVolume: {
            type: 'array',
            description: prompts.workouts.functions.calculateNextWorkoutVolume.fields.workoutVolume,
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                exerciseId: {
                  type: 'number',
                  description:
                    prompts.workouts.functions.calculateNextWorkoutVolume.fields.exerciseId,
                },
                sets: {
                  type: 'array',
                  description: prompts.workouts.functions.calculateNextWorkoutVolume.fields.sets,
                  minItems: 1,
                  items: {
                    type: 'object',
                    properties: {
                      setId: {
                        type: 'number',
                        description:
                          prompts.workouts.functions.calculateNextWorkoutVolume.fields.setId,
                      },
                      reps: {
                        type: 'number',
                        description:
                          prompts.workouts.functions.calculateNextWorkoutVolume.fields.reps,
                      },
                      weight: {
                        type: 'number',
                        description:
                          prompts.workouts.functions.calculateNextWorkoutVolume.fields.weight,
                      },
                    },
                    required: ['setId', 'reps', 'weight'],
                  },
                },
              },
              required: ['exerciseId', 'sets'],
            },
          },
        },
        required: ['messageToUser', 'workoutVolume'],
      },
    },
  ];
};

export const getParsePastWorkoutsFunctions = ():
  FunctionDeclaration[] | OpenAI.Chat.ChatCompletionCreateParams.Function[] => {
  return [
    {
      name: 'parsePastWorkouts',
      description: prompts.workouts.functions.parsePastWorkouts.description,
      parameters: {
        type: 'object',
        properties: {
          pastWorkouts: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                title: {
                  type: 'string',
                  description: prompts.workouts.functions.parsePastWorkouts.fields.title,
                },
                date: {
                  type: 'string',
                  description: prompts.workouts.functions.parsePastWorkouts.fields.date,
                },
                duration: {
                  type: 'number',
                  description: prompts.workouts.functions.parsePastWorkouts.fields.duration,
                },
                description: {
                  type: 'string',
                  description: prompts.workouts.functions.parsePastWorkouts.fields.description,
                },
                exercises: {
                  type: 'array',
                  minItems: 1,
                  items: {
                    type: 'object',
                    properties: {
                      name: {
                        type: 'string',
                      },
                      muscleGroup: {
                        type: 'string',
                      },
                      type: {
                        type: 'string',
                      },
                      sets: {
                        type: 'array',
                        minItems: 1,
                        items: {
                          type: 'object',
                          properties: {
                            reps: { type: 'number' },
                            weight: {
                              type: 'number',
                              description:
                                prompts.workouts.functions.parsePastWorkouts.fields.weight,
                            },
                            weightUnit: {
                              type: 'string',
                              enum: ['kg', 'lbs', 'none'],
                              description:
                                prompts.workouts.functions.parsePastWorkouts.fields.weightUnit,
                            },
                          },
                          required: ['reps', 'weight', 'weightUnit'],
                        },
                      },
                    },
                    required: ['name', 'muscleGroup', 'type', 'sets'],
                  },
                },
              },
              required: ['title', 'date', 'duration', 'description', 'exercises'],
            },
          },
        },
        required: ['pastWorkouts'],
      },
    },
  ];
};

export const getEnglishNamePromptNote = (): string => prompts.foods.englishNameNote;
