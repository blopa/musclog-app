import encoderRecord from '@/data/voiceRouterModel.json';
import { AiService } from '@/services/AiService';
import { embedWithVoiceRouter } from '@/services/localModels/llamaRuntime';
import { interpretVoiceCommand } from '@/services/voiceCommand';
import { embedVoiceSentence, resetVoiceRouterForTests } from '@/services/voiceRouter';
import { hasWorkoutVoiceHead, routeWorkoutVoiceSentence } from '@/services/workoutVoiceRouter';
import { requestNativeToolCall, requestStructured } from '@/utils/coachAI';
import { VOICE_ROUTER_HEAD, voiceRouterInput } from '@/utils/voiceCommand/router';
import { parseWorkoutVoiceHead, type WorkoutVoiceHead } from '@/utils/workoutVoice/head';
import {
  WORKOUT_SESSION_EXCLUDED_TOOLS,
  WORKOUT_VOICE_CLASSES,
  type WorkoutVoiceClass,
} from '@/utils/workoutVoice/types';

jest.mock('@/data/workoutVoiceHead.json', () => ({
  format: 'musclog-workout-voice',
  version: 1,
  untrained: true,
}));
jest.mock('@/services/localModels/llamaRuntime', () => ({
  embedWithVoiceRouter: jest.fn(),
}));
jest.mock('@/utils/aiTelemetry', () => ({ reportAiEvent: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/SettingsService', () => {
  const { settingsGetMock } = jest.requireActual('@/database/services/__tests__/settingsGetMock');
  return {
    SettingsService: {
      get: settingsGetMock(),
      getUnits: jest.fn().mockResolvedValue('metric'),
    },
  };
});
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  AVAILABLE_LANGUAGES: [],
  default: { t: (key: string) => key },
}));
jest.mock('@/services/AiService', () => ({ AiService: { getAiConfig: jest.fn() } }));
jest.mock('@/utils/coachAI', () => {
  class AiCreditsErrorMock extends Error {}
  class GatewayRateLimitErrorMock extends AiCreditsErrorMock {}
  return {
    AiCreditsError: AiCreditsErrorMock,
    GatewayRateLimitError: GatewayRateLimitErrorMock,
    isAiCreditsError: jest.fn(() => false),
    reportAiError: jest.fn(),
    requestNativeToolCall: jest.fn(),
    requestStructured: jest.fn(),
  };
});

const mockEmbedWithVoiceRouter = embedWithVoiceRouter as jest.MockedFunction<
  typeof embedWithVoiceRouter
>;
const mockGetAiConfig = AiService.getAiConfig as jest.Mock;
const mockRequestNativeToolCall = requestNativeToolCall as jest.Mock;
const mockRequestStructured = requestStructured as jest.Mock;

const CLASSES: WorkoutVoiceClass[] = [...WORKOUT_VOICE_CLASSES];
const DIMENSION = VOICE_ROUTER_HEAD.weights[0].length;
const REFERENCE_EMBEDDING = VOICE_ROUTER_HEAD.reference.embedding;
const NOW = new Date(2026, 10, 26, 12, 0, 0);
const ROUTER_CONFIG = { provider: 'on-device', engine: 'gguf', voiceRouter: true } as const;

function zeroRows(): number[][] {
  return CLASSES.map(() => new Array(DIMENSION).fill(0));
}

function voiceRouterWeightFor(tool: string): number[] {
  const index = VOICE_ROUTER_HEAD.classes.indexOf(tool);
  if (index === -1) {
    throw new Error(`Missing tool ${tool} in VOICE_ROUTER_HEAD`);
  }
  return [...VOICE_ROUTER_HEAD.weights[index]];
}

function buildWorkoutHead(
  configure: (weights: number[][], bias: number[]) => void
): WorkoutVoiceHead {
  const weights = zeroRows();
  const bias = CLASSES.map(() => 0);
  configure(weights, bias);
  const head = parseWorkoutVoiceHead(
    {
      format: 'musclog-workout-voice',
      version: 1,
      smoke: false,
      encoderSha256: encoderRecord.sha256,
      trainedOn: { sentences: 60, perClass: { log_set: 10, none: 10 } },
      classes: [...CLASSES],
      dimension: DIMENSION,
      weights,
      bias,
    },
    encoderRecord.sha256
  );
  if (!head) {
    throw new Error('Failed to build synthetic WorkoutVoiceHead');
  }
  return head;
}

function confidentLogSetHead(): WorkoutVoiceHead {
  return buildWorkoutHead((weights, bias) => {
    const logSetIndex = CLASSES.indexOf('log_set');
    for (let i = 0; i < CLASSES.length; i += 1) {
      bias[i] = i === logSetIndex ? 0 : -10;
    }
    weights[logSetIndex][0] = 10;
  });
}

function alwaysNoneHead(): WorkoutVoiceHead {
  return buildWorkoutHead((_weights, bias) => {
    const noneIndex = CLASSES.indexOf('none');
    for (let i = 0; i < CLASSES.length; i += 1) {
      bias[i] = i === noneIndex ? 10 : 0;
    }
  });
}

function lowConfidenceHead(): WorkoutVoiceHead {
  return buildWorkoutHead((_weights, bias) => {
    const logSetIndex = CLASSES.indexOf('log_set');
    bias[logSetIndex] = 0.1;
  });
}

function unitFirstAxisVector(): number[] {
  const vector = new Array(DIMENSION).fill(0);
  vector[0] = 1;
  return vector;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetVoiceRouterForTests();
  mockGetAiConfig.mockResolvedValue(ROUTER_CONFIG);
});

describe('hasWorkoutVoiceHead', () => {
  it('returns false for an untrained placeholder', () => {
    expect(hasWorkoutVoiceHead()).toBe(false);
  });

  it('returns true when a trained head is available', () => {
    const head = confidentLogSetHead();
    expect(hasWorkoutVoiceHead(() => head)).toBe(true);
  });
});

describe('routeWorkoutVoiceSentence', () => {
  it('returns fallback with null embedding and does not call embed for the placeholder head', async () => {
    const result = await routeWorkoutVoiceSentence('eighty kilos for eight');

    expect(result).toEqual({ kind: 'fallback', embedding: null });
    expect(mockEmbedWithVoiceRouter).not.toHaveBeenCalled();
  });

  it('returns fallback with null embedding when head is absent', async () => {
    const embed = jest.fn();

    const result = await routeWorkoutVoiceSentence('eighty kilos for eight', {
      head: () => null,
      embed,
    });

    expect(result).toEqual({ kind: 'fallback', embedding: null });
    expect(embed).not.toHaveBeenCalled();
  });

  it('returns fallback with null embedding when encoder is missing (embed returns null)', async () => {
    const head = confidentLogSetHead();
    const embed = jest.fn().mockResolvedValue(null);

    const result = await routeWorkoutVoiceSentence('eighty kilos for eight', {
      head: () => head,
      embed,
    });

    expect(embed).toHaveBeenCalledWith('eighty kilos for eight');
    expect(result).toEqual({ kind: 'fallback', embedding: null });
  });

  it('returns workout result for a confident non-none class without needing any AI provider', async () => {
    mockGetAiConfig.mockResolvedValue(null);
    const head = confidentLogSetHead();
    const vector = unitFirstAxisVector();
    const embed = jest.fn().mockResolvedValue(vector);

    const result = await routeWorkoutVoiceSentence('eighty kilos for eight', {
      head: () => head,
      embed,
    });

    expect(result.kind).toBe('workout');
    if (result.kind === 'workout') {
      expect(result.label).toBe('log_set');
      expect(result.probability).toBeGreaterThan(0.99);
    }
    expect(mockRequestNativeToolCall).not.toHaveBeenCalled();
    expect(mockRequestStructured).not.toHaveBeenCalled();
  });

  it('returns fallback carrying the exact computed embedding when head predicts none', async () => {
    const head = alwaysNoneHead();
    const vector = unitFirstAxisVector();
    const embed = jest.fn().mockResolvedValue(vector);

    const result = await routeWorkoutVoiceSentence('I weigh 82.4 kilos', {
      head: () => head,
      embed,
    });

    expect(result.kind).toBe('fallback');
    if (result.kind === 'fallback') {
      expect(result.embedding).toBe(vector);
    }
  });

  it('returns fallback carrying the exact computed embedding when confidence is below threshold', async () => {
    const head = lowConfidenceHead();
    const vector = unitFirstAxisVector();
    const embed = jest.fn().mockResolvedValue(vector);

    const result = await routeWorkoutVoiceSentence('maybe something', {
      head: () => head,
      embed,
    });

    expect(result.kind).toBe('fallback');
    if (result.kind === 'fallback') {
      expect(result.embedding).toBe(vector);
    }
  });
});

describe('single-embedding routing precedence and fallback with interpretVoiceCommand', () => {
  it('wins on confident workout class: calls embedWithVoiceRouter once, skips AI model even without AiConfig', async () => {
    mockGetAiConfig.mockResolvedValue(null);
    const head = confidentLogSetHead();
    const transcript = '80 kg for 8';
    mockEmbedWithVoiceRouter.mockResolvedValueOnce([unitFirstAxisVector(), REFERENCE_EMBEDDING]);

    const result = await routeWorkoutVoiceSentence(transcript, {
      head: () => head,
      embed: embedVoiceSentence,
    });

    expect(result.kind).toBe('workout');
    if (result.kind === 'workout') {
      expect(result.label).toBe('log_set');
    }
    expect(mockEmbedWithVoiceRouter).toHaveBeenCalledTimes(1);
    expect(mockEmbedWithVoiceRouter).toHaveBeenCalledWith([
      voiceRouterInput(transcript),
      voiceRouterInput(VOICE_ROUTER_HEAD.reference.text),
    ]);
    expect(mockRequestNativeToolCall).not.toHaveBeenCalled();
    expect(mockRequestStructured).not.toHaveBeenCalled();
  });

  it('falls through on none and rejects an excluded voice-router tool as cantDetermine with filtered offered list and single embedding', async () => {
    const head = alwaysNoneHead();
    const transcript = 'start my leg day';
    const embedding = voiceRouterWeightFor('start_workout');
    mockEmbedWithVoiceRouter.mockResolvedValueOnce([embedding, REFERENCE_EMBEDDING]);

    const route = await routeWorkoutVoiceSentence(transcript, {
      head: () => head,
      embed: embedVoiceSentence,
    });

    expect(route).toEqual({ kind: 'fallback', embedding });
    if (route.kind !== 'fallback') {
      throw new Error('expected fallback');
    }

    const outcome = await interpretVoiceCommand(transcript, {
      now: NOW,
      excludeTools: WORKOUT_SESSION_EXCLUDED_TOOLS,
      embedding: route.embedding,
    });

    expect(mockEmbedWithVoiceRouter).toHaveBeenCalledTimes(1);
    expect(outcome.kind).toBe('rejected');
    expect(outcome).toMatchObject({ kind: 'rejected', reason: 'cantDetermine' });
    if (outcome.kind === 'rejected') {
      for (const excluded of WORKOUT_SESSION_EXCLUDED_TOOLS) {
        expect(outcome.offered).not.toContain(excluded);
      }
      expect(outcome.offered).toContain('log_weight');
      expect(outcome.offered).toContain('ask_coach');
    }
    expect(mockRequestNativeToolCall).not.toHaveBeenCalled();
    expect(mockRequestStructured).not.toHaveBeenCalled();
  });

  it('falls through on none to an allowed voice-router tool (ask_coach) reusing the single embedding', async () => {
    const head = alwaysNoneHead();
    const transcript = 'how much protein should I eat today';
    const embedding = voiceRouterWeightFor('ask_coach');
    mockEmbedWithVoiceRouter.mockResolvedValueOnce([embedding, REFERENCE_EMBEDDING]);

    const route = await routeWorkoutVoiceSentence(transcript, {
      head: () => head,
      embed: embedVoiceSentence,
    });

    expect(route).toEqual({ kind: 'fallback', embedding });
    if (route.kind !== 'fallback') {
      throw new Error('expected fallback');
    }

    const outcome = await interpretVoiceCommand(transcript, {
      now: NOW,
      excludeTools: WORKOUT_SESSION_EXCLUDED_TOOLS,
      embedding: route.embedding,
    });

    expect(mockEmbedWithVoiceRouter).toHaveBeenCalledTimes(1);
    expect(outcome).toMatchObject({
      kind: 'action',
      action: { kind: 'askCoach' },
    });
    if (outcome.kind === 'action') {
      for (const excluded of WORKOUT_SESSION_EXCLUDED_TOOLS) {
        expect(outcome.offered).not.toContain(excluded);
      }
    }
    expect(mockRequestNativeToolCall).not.toHaveBeenCalled();
    expect(mockRequestStructured).not.toHaveBeenCalled();
  });

  it('falls through on low-confidence workout class to allowed log_weight reusing the single embedding', async () => {
    const head = lowConfidenceHead();
    const transcript = 'I weigh 82.4 kilos';
    const embedding = voiceRouterWeightFor('log_weight');
    mockEmbedWithVoiceRouter.mockResolvedValueOnce([embedding, REFERENCE_EMBEDDING]);
    mockRequestNativeToolCall.mockResolvedValueOnce({
      text: '',
      toolCalls: [{ name: 'log_weight', arguments: '{"weight":"82.4"}' }],
    });

    const route = await routeWorkoutVoiceSentence(transcript, {
      head: () => head,
      embed: embedVoiceSentence,
    });

    expect(route).toEqual({ kind: 'fallback', embedding });
    if (route.kind !== 'fallback') {
      throw new Error('expected fallback');
    }

    const outcome = await interpretVoiceCommand(transcript, {
      now: NOW,
      excludeTools: WORKOUT_SESSION_EXCLUDED_TOOLS,
      embedding: route.embedding,
    });

    expect(mockEmbedWithVoiceRouter).toHaveBeenCalledTimes(1);
    expect(mockRequestNativeToolCall).toHaveBeenCalledTimes(1);
    expect(outcome).toMatchObject({
      kind: 'action',
      action: { kind: 'logWeight', weightKg: 82.4 },
    });
    if (outcome.kind === 'action') {
      for (const excluded of WORKOUT_SESSION_EXCLUDED_TOOLS) {
        expect(outcome.offered).not.toContain(excluded);
      }
    }
  });

  it('runs interpretVoiceCommand normally with excluded tools and zero workout-head interference when placeholder head is shipped', async () => {
    const transcript = 'I weigh 82.4 kilos';
    const embedding = voiceRouterWeightFor('log_weight');
    mockEmbedWithVoiceRouter.mockResolvedValueOnce([embedding, REFERENCE_EMBEDDING]);
    mockRequestNativeToolCall.mockResolvedValueOnce({
      text: '',
      toolCalls: [{ name: 'log_weight', arguments: '{"weight":"82.4"}' }],
    });

    const workoutRoute = await routeWorkoutVoiceSentence(transcript);
    expect(workoutRoute).toEqual({ kind: 'fallback', embedding: null });
    expect(mockEmbedWithVoiceRouter).not.toHaveBeenCalled();

    const outcome = await interpretVoiceCommand(transcript, {
      now: NOW,
      excludeTools: WORKOUT_SESSION_EXCLUDED_TOOLS,
    });

    expect(mockEmbedWithVoiceRouter).toHaveBeenCalledTimes(1);
    expect(outcome).toMatchObject({
      kind: 'action',
      action: { kind: 'logWeight', weightKg: 82.4 },
    });
    if (outcome.kind === 'action') {
      for (const excluded of WORKOUT_SESSION_EXCLUDED_TOOLS) {
        expect(outcome.offered).not.toContain(excluded);
      }
      expect(outcome.offered).toContain('log_weight');
    }
  });
});
