import { writeFileSync } from 'fs';

import { AiCustomPromptService } from '@/database/services/AiCustomPromptService';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { WorkoutService } from '@/database/services/WorkoutService';
import type { AssembledContext } from '@/services/coachContext/assemble';
import { loadCoachSnapshot } from '@/services/coachSnapshot';
import { bothForms } from '@/utils/coachContext/contextSources';
import { dataBudgetChars, fitContextBlocks } from '@/utils/coachContext/fitBlocks';
import { formatAppHelp } from '@/utils/coachContext/formatAppHelp';
import { formatBody, type BodyInput } from '@/utils/coachContext/formatBody';
import { formatFoodHistory, type FoodHistoryInput } from '@/utils/coachContext/formatFoodHistory';
import { formatGoals, type GoalsInput } from '@/utils/coachContext/formatGoals';
import { formatLiftHistory, type LiftHistoryInput } from '@/utils/coachContext/formatLiftHistory';
import { formatMuscleLoad, type MuscleLoadInput } from '@/utils/coachContext/formatMuscleLoad';
import { formatPlan, type PlanInput } from '@/utils/coachContext/formatPlan';
import {
  formatRecentTraining,
  type RecentTrainingInput,
} from '@/utils/coachContext/formatRecentTraining';
import { formatReviewState, type ReviewStateInput } from '@/utils/coachContext/formatReviewState';
import { formatTodayFood, type TodayFoodInput } from '@/utils/coachContext/formatTodayFood';
import { COACH_DATA_LABELS, type CoachDataLabel } from '@/utils/rules/coach';
import type { ContextBlock } from '@/utils/coachContext/types';
import { coachRules } from '@/utils/rules/coach';

import { getChatMessagePromptContent, getOnDeviceIdentityReminder } from '../prompts';

import routing from './fixtures/coachReplay/routing.json';
import scenarios from './fixtures/coachReplay/scenarios.json';

const mockIntuitiveEating = { value: false };
jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn() },
}));

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn(), getWorkoutWithDetails: jest.fn() },
}));

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatest: jest.fn() },
}));

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getRecentNutritionLogs: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getUnits: jest.fn(),
    getNutritionLogHistoryDays: jest.fn(),
    get: jest.fn(async (setting: { type: string; defaultValue: unknown }) =>
      setting.type === 'intuitive_eating_mode' ? mockIntuitiveEating.value : setting.defaultValue
    ),
  },
}));

jest.mock('@/services/coachSnapshot', () => ({
  loadCoachSnapshot: jest.fn(),
}));

jest.mock('@/database/services/AiCustomPromptService', () => ({
  AiCustomPromptService: { getActivePrompts: jest.fn(), getMemoriesForPrompt: jest.fn() },
}));

type Block = { short: string; long: string };

type Fixture = {
  snapshot: string | null;
  workouts: {
    id: string;
    workoutName: string;
    startedAt: string;
    completedAt: string;
    totalVolume: number;
    sets: { exerciseName: string; reps: number; weight: number }[];
  }[];
  meals: { date: string; displayName: string }[];
};

type RoutingCase = {
  name: string;
  scenario: string | null;
  language: string;
  context: 'general' | 'nutrition' | 'exercise';
  history: { role: string; content: string }[];
  userMessage: string;
  gold: CoachDataLabel[];
  goldNone: boolean;
  data: Partial<Record<CoachDataLabel, unknown>>;
  todayFixture: Fixture;
  rubric: string[];
};

const cases = (routing as unknown as { cases: RoutingCase[] }).cases;
const profile = (routing as unknown as { profile: Record<string, string> }).profile;
const scenarioNames = new Set(scenarios.map((scenario) => scenario.name));
const CONTEXT_CHARS = { gguf: 8000, apple: 4500 };
const DATA_BUDGET = dataBudgetChars({
  contextChars: 8000,
  systemPromptChars: coachRules.budget.fixedPromptChars,
});
const LOCAL_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
const CYCLE_WORDS = /menstru|cycle|period/i;

const ms = (iso: string) => new Date(iso).getTime();

function reviveDates(value: unknown): unknown {
  if (typeof value === 'string') {
    return LOCAL_ISO.test(value) ? new Date(value) : value;
  }

  if (Array.isArray(value)) {
    return value.map(reviveDates);
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [key, reviveDates(inner)])
    );
  }

  return value;
}

function formatLabel(label: CoachDataLabel, input: unknown): Block | null {
  switch (label) {
    case 'today_food':
      return formatTodayFood(input as TodayFoodInput);
    case 'food_history':
      return formatFoodHistory(input as FoodHistoryInput);
    case 'lift_history':
      return formatLiftHistory(input as LiftHistoryInput);
    case 'recent_training':
      return formatRecentTraining(input as RecentTrainingInput);
    case 'muscle_load':
      return formatMuscleLoad(input as MuscleLoadInput);
    case 'plan':
      return formatPlan(input as PlanInput);
    case 'body':
      return formatBody(input as BodyInput);
    case 'goals':
      return formatGoals(input as GoalsInput);
    case 'review_state':
      return formatReviewState(input as ReviewStateInput);
    case 'app_help':
      return formatAppHelp(
        input as { id: string; text: string }[],
        coachRules.retrieval.appHelpTopKShort
      );
  }
}

function detailsFor(workout: Fixture['workouts'][number]) {
  const exerciseIds = new Map<string, string>();
  const sets = workout.sets.map((set) => {
    if (!exerciseIds.has(set.exerciseName)) {
      exerciseIds.set(set.exerciseName, `ex-${exerciseIds.size + 1}`);
    }

    return {
      exerciseId: exerciseIds.get(set.exerciseName),
      reps: set.reps,
      weight: set.weight,
      partials: 0,
      completionStatus: 'performed',
    };
  });

  return {
    workoutLog: {
      workoutName: workout.workoutName,
      startedAt: ms(workout.startedAt),
      completedAt: ms(workout.completedAt),
      totalVolume: workout.totalVolume,
    },
    sets,
    exercises: [...exerciseIds].map(([name, id]) => ({ id, name })),
  };
}

function mockToday(fixture: Fixture) {
  jest
    .mocked(WorkoutService.getWorkoutHistory)
    .mockResolvedValue(
      fixture.workouts.slice(0, 4).map((workout) => ({ id: workout.id }) as never)
    );
  jest.mocked(WorkoutService.getWorkoutWithDetails).mockImplementation(async (id: string) => {
    const workout = fixture.workouts.find((entry) => entry.id === id);
    return detailsFor(workout!) as never;
  });
  jest
    .mocked(NutritionService.getRecentNutritionLogs)
    .mockResolvedValue(
      fixture.meals.map(
        (meal) => ({ log: { date: ms(meal.date) }, displayName: meal.displayName }) as never
      )
    );
  jest.mocked(loadCoachSnapshot).mockResolvedValue(fixture.snapshot);
}

function setUpMocks(c: RoutingCase) {
  jest.mocked(UserService.getCurrentUser).mockResolvedValue(profile as never);
  jest.mocked(UserMetricService.getLatest).mockResolvedValue(null);
  jest.mocked(SettingsService.getUnits).mockResolvedValue('metric');
  jest.mocked(SettingsService.getNutritionLogHistoryDays).mockResolvedValue('7');
  jest.mocked(AiCustomPromptService.getActivePrompts).mockResolvedValue([]);
  jest.mocked(AiCustomPromptService.getMemoriesForPrompt).mockResolvedValue([]);
  (SettingsService.get as jest.Mock) = settingsGetMock({ coachPersona: 'loggy' });
  mockToday(c.todayFixture);
}

const build = async (c: RoutingCase, routed?: AssembledContext) =>
  (
    await getChatMessagePromptContent(
      c.language,
      undefined,
      c.context,
      'on-device',
      routed ? { routed } : {}
    )
  ).text;

type Prepared = {
  c: RoutingCase;
  blocks: Partial<Record<CoachDataLabel, Block>>;
  fit: ReturnType<typeof fitContextBlocks>;
  today: string;
  none: string;
  gold: string;
  head: string;
  tail: string;
};

let prepared: Prepared[] = [];

const freezeReplayClock = () =>
  jest.useFakeTimers({
    now: new Date(2026, 11, 4, 12, 0),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  });

beforeAll(async () => {
  freezeReplayClock();

  for (const c of cases) {
    setUpMocks(c);
    const today = await build(c);

    const blocks: Partial<Record<CoachDataLabel, Block>> = {};
    for (const label of COACH_DATA_LABELS) {
      if (c.data[label] === undefined) {
        continue;
      }

      const block = formatLabel(label, reviveDates(c.data[label]));
      if (block) {
        blocks[label] = block;
      }
    }

    const goldBlocks: ContextBlock[] = c.gold.flatMap((label) =>
      blocks[label] ? [{ label, ...blocks[label], sources: bothForms({ kind: 'body' }) }] : []
    );
    const fit = fitContextBlocks(goldBlocks, DATA_BUDGET);

    const none = await build(c, { kind: 'none' });
    const gold =
      c.gold.length === 0
        ? none
        : await build(c, {
            kind: 'routed',
            text: fit.text,
            labels: c.gold,
            sources: fit.sources,
            shrunk: fit.shrunk,
            dropped: fit.dropped,
          });

    const lines = none.split('\n');
    const todayLine = lines.findIndex((line) => line.startsWith('Today: '));
    prepared.push({
      c,
      blocks,
      fit,
      today,
      none,
      gold,
      head: lines.slice(0, todayLine + 1).join('\n'),
      tail: lines[lines.length - 1],
    });
  }

  jest.useRealTimers();
});

const rebuild = (p: Prepared, text: string) =>
  text ? `${p.head}\n${text}\n\n${p.tail}` : `${p.head}\n\n${p.tail}`;

const snapshotLines = (c: RoutingCase) =>
  (c.todayFixture.snapshot ?? '').split('\n').filter((line) => line.startsWith('- '));

describe('coach replay routing fixtures', () => {
  it('covers every scenario of scenarios.json and adds the new cases', () => {
    for (const name of scenarioNames) {
      expect(cases.some((c) => c.scenario === name)).toBe(true);
    }

    expect(cases.filter((c) => c.scenario === null).length).toBeGreaterThanOrEqual(12);
  });

  it('has valid labels in every case', () => {
    for (const { c } of prepared) {
      expect(new Set(c.gold).size).toBe(c.gold.length);
      for (const label of c.gold) {
        expect(COACH_DATA_LABELS).toContain(label);
      }

      for (const label of Object.keys(c.data)) {
        expect(COACH_DATA_LABELS).toContain(label);
      }

      if (c.goldNone) {
        expect(c.gold).toEqual([]);
      }
    }
  });

  it('gives every gold label with data a block whose short form is no longer than its long form', () => {
    for (const { c, blocks } of prepared) {
      for (const label of c.gold) {
        if (c.data[label] === undefined) {
          expect(blocks[label]).toBeUndefined();
          continue;
        }

        const block = blocks[label];
        expect(block).toBeDefined();
        expect(block!.short.length).toBeLessThanOrEqual(block!.long.length);
      }
    }
  });

  it('puts the fitted block text in the gold prompt and none of the snapshot-only lines', () => {
    for (const p of prepared) {
      if (p.fit.text) {
        expect(p.gold).toContain(p.fit.text);
      }

      const blockText = Object.values(p.blocks)
        .map((block) => block!.long)
        .join('\n');
      for (const line of snapshotLines(p.c)) {
        if (!blockText.includes(line)) {
          expect(p.gold).not.toContain(line);
        }
      }
    }
  });

  it('gives the none prompt no app data', () => {
    for (const { none, blocks, c } of prepared) {
      expect(none).not.toContain('Their recent workouts');
      for (const line of snapshotLines(c)) {
        expect(none).not.toContain(line);
      }

      for (const block of Object.values(blocks)) {
        expect(none).not.toContain(block!.short);
      }
    }
  });

  it('builds the today prompt deterministically with the mocks', async () => {
    for (const p of prepared) {
      setUpMocks(p.c);
      freezeReplayClock();
      const again = await build(p.c);
      jest.useRealTimers();

      expect(again).toBe(p.today);
      expect(p.today).toContain('Their recent workouts:');
      if (p.c.todayFixture.snapshot) {
        expect(p.today).toContain(p.c.todayFixture.snapshot);
      }
    }
  });

  it('keeps the gold-fit text within the data budget', () => {
    for (const { fit } of prepared) {
      expect(fit.text.length).toBeLessThanOrEqual(DATA_BUDGET);
    }
  });

  it('makes the gold prompt shorter than today for at least half of the cases with data', () => {
    const withData = prepared.filter(({ fit }) => fit.text.length > 0);
    const shorter = withData.filter(({ gold, today }) => gold.length < today.length);

    expect(shorter.length * 2).toBeGreaterThanOrEqual(withData.length);
  });

  it('rebuilds the gold prompt exactly from promptParts', () => {
    for (const p of prepared) {
      expect(rebuild(p, p.fit.text)).toBe(p.gold);
      expect(p.tail).toBe(getOnDeviceIdentityReminder('Loggy'));
    }
  });

  it('mentions no menstrual cycles or periods', () => {
    for (const { c } of prepared) {
      const text = JSON.stringify([c.userMessage, c.history, c.rubric]);
      expect(text).not.toMatch(CYCLE_WORDS);
    }
  });

  it('writes the replay file when COACH_REPLAY_OUT names a path', () => {
    expect(prepared).toHaveLength(cases.length);

    const out = process.env.COACH_REPLAY_OUT;
    if (!out) {
      return;
    }

    const emitted = {
      format: 'musclog-coach-replay',
      version: 1,
      rules: coachRules,
      contextChars: CONTEXT_CHARS,
      cases: prepared.map((p) => ({
        name: p.c.name,
        scenario: p.c.scenario,
        language: p.c.language,
        history: p.c.history,
        userMessage: p.c.userMessage,
        gold: p.c.gold,
        goldNone: p.c.goldNone,
        rubric: p.c.rubric,
        prompts: { today: p.today, none: p.none, gold: p.gold },
        blocks: Object.fromEntries(
          Object.entries(p.blocks).map(([label, block]) => [
            label,
            { short: block!.short, long: block!.long },
          ])
        ),
        goldFit: { text: p.fit.text, shrunk: p.fit.shrunk, dropped: p.fit.dropped },
        promptParts: { head: p.head, tail: p.tail },
      })),
    };

    writeFileSync(out, JSON.stringify(emitted, null, 2));
  });
});
