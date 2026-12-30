import { SettingsService } from '@/database/services/SettingsService';
import { AiService } from '@/services/AiService';
import { interpretVoiceCommand } from '@/services/voiceCommand';
import { routeVoiceSentence } from '@/services/voiceRouter';
import { AiCancelledError } from '@/utils/aiErrors';
import { reportAiEvent } from '@/utils/aiTelemetry';
import {
  AiCreditsError,
  reportAiError,
  requestNativeToolCall,
  requestStructured,
} from '@/utils/coachAI';
import { prepareChatText, sanitizeUserInput } from '@/utils/promptSanitizer';
import {
  buildNativeVoiceTools,
  nativeVoiceExamples,
  nativeVoiceMessages,
} from '@/utils/voiceCommand/nativeTools';
import { getVoiceCommandSystemPrompt } from '@/utils/voiceCommand/prompt';
import type { VoiceActionTool } from '@/utils/voiceCommand/types';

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
jest.mock('@/utils/aiTelemetry', () => ({ reportAiEvent: jest.fn() }));
jest.mock('@/services/voiceRouter', () => ({ routeVoiceSentence: jest.fn() }));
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

const mockGetAiConfig = AiService.getAiConfig as jest.Mock;
const mockGetSetting = SettingsService.get as jest.Mock;

const GGUF_OFFERED: VoiceActionTool[] = ['search_food', 'copy_meal', 'log_weight'];
const ALL_OFFERED: VoiceActionTool[] = [
  'search_food',
  'copy_meal',
  'log_weight',
  'log_meal',
  'add_note',
  'go_to',
  'ask_coach',
  'start_workout',
  'log_cardio',
  'open_camera',
  'log_measurement',
  'log_body_fat',
];
const mockRequest = requestStructured as jest.Mock;
const mockNativeRequest = requestNativeToolCall as jest.Mock;
const mockReportAiError = reportAiError as jest.Mock;
const mockReportAiEvent = reportAiEvent as jest.Mock;

const NOW = new Date(2026, 10, 26, 12, 0, 0);
const TRANSCRIPT = 'I had the same breakfast as yesterday';

beforeEach(() => {
  jest.clearAllMocks();
  mockGetAiConfig.mockResolvedValue({ provider: 'gemini', apiKey: 'key' });
});

describe('interpretVoiceCommand', () => {
  it('is unavailable and makes no request when no provider is configured', async () => {
    mockGetAiConfig.mockResolvedValue(null);

    await expect(interpretVoiceCommand(TRANSCRIPT, { now: NOW })).resolves.toEqual({
      kind: 'unavailable',
    });
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('turns an ok reply into a copyMeal action', async () => {
    mockRequest.mockResolvedValue({
      kind: 'ok',
      value: {
        commands: [{ tool: 'copy_meal', meal: 'breakfast', from_day: 'yesterday' }],
      },
    });

    const outcome = await interpretVoiceCommand(TRANSCRIPT, { now: NOW });

    expect(outcome).toEqual({
      kind: 'action',
      offered: expect.any(Array),
      action: expect.objectContaining({
        kind: 'copyMeal',
        meals: { source: 'breakfast', target: 'breakfast' },
      }),
    });
  });

  it('rejects cant_determine_tool as cantDetermine', async () => {
    mockRequest.mockResolvedValue({
      kind: 'ok',
      value: { commands: [{ tool: 'cant_determine_tool' }] },
    });

    await expect(interpretVoiceCommand(TRANSCRIPT, { now: NOW })).resolves.toEqual({
      kind: 'rejected',
      reason: 'cantDetermine',
      offered: expect.any(Array),
    });
  });

  it('rejects none as noAction', async () => {
    mockRequest.mockResolvedValue({ kind: 'ok', value: { commands: [{ tool: 'none' }] } });

    await expect(interpretVoiceCommand(TRANSCRIPT, { now: NOW })).resolves.toEqual({
      kind: 'rejected',
      reason: 'noAction',
      offered: expect.any(Array),
    });
  });

  it('treats an empty command list as cantDetermine', async () => {
    mockRequest.mockResolvedValue({ kind: 'ok', value: { commands: [] } });

    await expect(interpretVoiceCommand(TRANSCRIPT, { now: NOW })).resolves.toEqual({
      kind: 'rejected',
      reason: 'cantDetermine',
      offered: expect.any(Array),
    });
  });

  it('rejects a malformed reply as unreadable and reports it without the transcript', async () => {
    mockRequest.mockResolvedValue({ kind: 'ok', value: 'not an object' });

    await expect(interpretVoiceCommand(TRANSCRIPT, { now: NOW })).resolves.toEqual({
      kind: 'rejected',
      reason: 'unreadable',
      offered: expect.any(Array),
    });
    expect(mockReportAiEvent).toHaveBeenCalledWith(
      'voice-command-unusable',
      expect.objectContaining({ provider: 'gemini', operation: 'voiceCommand' })
    );
    expect(JSON.stringify(mockReportAiEvent.mock.calls)).not.toContain(TRANSCRIPT);
  });

  it('makes one extraction request with the transcript wrapped and no custom prompts', async () => {
    mockRequest.mockResolvedValue({ kind: 'ok', value: { commands: [{ tool: 'none' }] } });
    const controller = new AbortController();

    await interpretVoiceCommand(TRANSCRIPT, { now: NOW, signal: controller.signal });

    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockRequest).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'gemini', apiKey: 'key', signal: controller.signal }),
      expect.objectContaining({
        operation: 'voiceCommand',
        task: 'extraction',
        history: [],
        systemPrompt: getVoiceCommandSystemPrompt(),
        userMessage: sanitizeUserInput(TRANSCRIPT),
      })
    );
  });

  it('rejects a search for a food that was never said, whichever tool picked it', async () => {
    mockRequest.mockResolvedValue({
      kind: 'ok',
      value: { commands: [{ tool: 'search_food', food: 'banana' }] },
    });

    await expect(interpretVoiceCommand('What did I eat yesterday?', { now: NOW })).resolves.toEqual(
      { kind: 'rejected', reason: 'cantDetermine', offered: expect.any(Array) }
    );
  });

  it('rejects a command whose argument is not an allowed value', async () => {
    mockRequest.mockResolvedValue({
      kind: 'ok',
      value: { commands: [{ tool: 'copy_meal', meal: 'breakfast', from_day: 'tomorrow' }] },
    });

    await expect(interpretVoiceCommand(TRANSCRIPT, { now: NOW })).resolves.toEqual({
      kind: 'rejected',
      reason: 'cantDetermine',
      offered: expect.any(Array),
    });
  });

  it('rethrows a generic error and reports it through reportAiError', async () => {
    const error = new Error('boom');
    mockRequest.mockRejectedValue(error);

    await expect(interpretVoiceCommand(TRANSCRIPT, { now: NOW })).rejects.toBe(error);
    expect(mockReportAiError).toHaveBeenCalledWith(error, 'voiceCommand.interpret');
  });

  it('rethrows a cancel as it is and does not report it', async () => {
    const cancelled = new AiCancelledError();
    mockRequest.mockRejectedValue(cancelled);

    await expect(interpretVoiceCommand(TRANSCRIPT, { now: NOW })).rejects.toBe(cancelled);
    expect(mockReportAiError).not.toHaveBeenCalled();
  });

  it('turns a spent allowance into a credits error and reports it', async () => {
    const error = new Error('402');
    mockRequest.mockRejectedValue(error);
    const { isAiCreditsError } = jest.requireMock('@/utils/coachAI') as {
      isAiCreditsError: jest.Mock;
    };
    isAiCreditsError.mockReturnValueOnce(true);

    await expect(interpretVoiceCommand(TRANSCRIPT, { now: NOW })).rejects.toBeInstanceOf(
      AiCreditsError
    );
    expect(mockReportAiError).toHaveBeenCalledWith(error, 'voiceCommand.interpret');
  });
});

describe('interpretVoiceCommand on the downloaded model', () => {
  const GGUF = { provider: 'on-device', engine: 'gguf', vision: true };

  beforeEach(() => {
    mockGetAiConfig.mockResolvedValue(GGUF);
  });

  it("asks in the model's own tool-call format: the example turns, then the sentence", async () => {
    mockNativeRequest.mockResolvedValue({ text: 'Hello Pablo!', toolCalls: [] });
    const controller = new AbortController();

    await interpretVoiceCommand('Hello my name is Pablo', { now: NOW, signal: controller.signal });

    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockNativeRequest).toHaveBeenCalledTimes(1);
    expect(mockNativeRequest).toHaveBeenCalledWith(
      expect.objectContaining({ ...GGUF, signal: controller.signal }),
      {
        operation: 'voiceCommand',
        redactDump: true,
        messages: [
          ...nativeVoiceExamples(GGUF_OFFERED),
          { role: 'user', content: prepareChatText('Hello my name is Pablo') },
        ],
        tools: buildNativeVoiceTools(GGUF_OFFERED),
      }
    );
  });

  it('gives the text model its instruction and its own tool wording on a first try', async () => {
    mockGetAiConfig.mockResolvedValue({ ...GGUF, textModel: true });
    mockNativeRequest.mockResolvedValue({ text: 'Okay.', toolCalls: [] });

    await interpretVoiceCommand('Hello my name is Pablo', { now: NOW });

    expect(mockNativeRequest).toHaveBeenCalledWith(
      expect.objectContaining({ ...GGUF, textModel: true }),
      {
        operation: 'voiceCommand',
        redactDump: true,
        messages: [
          ...nativeVoiceMessages(ALL_OFFERED.slice(0, 5), undefined, 'text'),
          { role: 'user', content: prepareChatText('Hello my name is Pablo') },
        ],
        tools: buildNativeVoiceTools(ALL_OFFERED.slice(0, 5), undefined, 'text'),
      }
    );
  });

  it('sends the example turns once the person picked a tool, with the text model wording', async () => {
    mockGetAiConfig.mockResolvedValue({ ...GGUF, textModel: true });
    mockNativeRequest.mockResolvedValue({ text: '', toolCalls: [] });

    await interpretVoiceCommand('I had the same breakfast as yesterday.', {
      now: NOW,
      tool: 'copy_meal',
    });

    const [, request] = mockNativeRequest.mock.calls[mockNativeRequest.mock.calls.length - 1];

    expect(request.messages.slice(0, -1)).toEqual(nativeVoiceExamples(ALL_OFFERED.slice(0, 5)));
    expect(request.tools).toEqual(
      buildNativeVoiceTools(ALL_OFFERED.slice(0, 5), 'copy_meal', 'text')
    );
  });

  it('reads a reply with no tool call as not a request', async () => {
    mockNativeRequest.mockResolvedValue({ text: 'Hello Pablo!', toolCalls: [] });

    await expect(interpretVoiceCommand('Hello my name is Pablo', { now: NOW })).resolves.toEqual({
      kind: 'rejected',
      reason: 'noAction',
      offered: expect.any(Array),
    });
  });

  it('turns a tool call into an action', async () => {
    mockNativeRequest.mockResolvedValue({
      text: '',
      toolCalls: [{ name: 'search_food', arguments: '{"food":"eggs","meal":"breakfast"}' }],
    });

    await expect(
      interpretVoiceCommand('I had two eggs for breakfast', { now: NOW })
    ).resolves.toEqual({
      kind: 'action',
      offered: expect.any(Array),
      action: expect.objectContaining({ kind: 'searchFood', query: 'eggs', mealType: 'breakfast' }),
    });
  });

  it('rejects the filler arguments the model writes when it has nothing to copy', async () => {
    mockNativeRequest.mockResolvedValue({
      text: '',
      toolCalls: [{ name: 'copy_meal', arguments: '{"meal":"lunch","from_day":"tomorrow"}' }],
    });

    await expect(interpretVoiceCommand('I went to the gym', { now: NOW })).resolves.toEqual({
      kind: 'rejected',
      reason: 'cantDetermine',
      offered: expect.any(Array),
    });
  });

  it('reports arguments that are not JSON as an unreadable reply', async () => {
    mockNativeRequest.mockResolvedValue({
      text: '',
      toolCalls: [{ name: 'search_food', arguments: 'food=eggs' }],
    });

    await expect(interpretVoiceCommand('I had eggs', { now: NOW })).resolves.toEqual({
      kind: 'rejected',
      reason: 'unreadable',
      offered: expect.any(Array),
    });
    expect(mockReportAiEvent).toHaveBeenCalledWith(
      'voice-command-unusable',
      expect.objectContaining({ provider: 'on-device', operation: 'voiceCommand' })
    );
  });
});

describe('interpretVoiceCommand with the tool the person picked', () => {
  const config = { provider: 'on-device', engine: 'gguf' };
  const call = (name: string, args: string) => ({
    text: '',
    toolCalls: [{ id: 'c', name, arguments: args }],
  });

  beforeEach(() => {
    mockGetAiConfig.mockResolvedValue(config);
  });

  it.each([
    ['start_workout', 'Start my workout', { kind: 'startWorkout', said: 'Start my workout' }],
    ['ask_coach', 'How much protein?', { kind: 'askCoach', text: 'How much protein?' }],
  ] as const)('resolves a picked %s without a model request', async (tool, transcript, action) => {
    await expect(interpretVoiceCommand(transcript, { now: NOW, tool })).resolves.toEqual({
      kind: 'action',
      offered: GGUF_OFFERED,
      action,
    });
    expect(mockNativeRequest).not.toHaveBeenCalled();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('refuses a picked camera tool on a device without a camera', async () => {
    await expect(
      interpretVoiceCommand('open the camera', { now: NOW, tool: 'open_camera', hasCamera: false })
    ).resolves.toEqual({ kind: 'rejected', reason: 'cantDetermine', offered: GGUF_OFFERED });
    expect(mockNativeRequest).not.toHaveBeenCalled();
  });

  it('offers only that tool and ignores the values it cannot use', async () => {
    mockNativeRequest.mockResolvedValue(
      call('copy_meal', '{"meal":"breakfast","from_meal":"tomorrow","from_day":"yesterday"}')
    );

    const outcome = await interpretVoiceCommand('I had the same breakfast as yesterday.', {
      now: NOW,
      tool: 'copy_meal',
    });

    expect(
      mockNativeRequest.mock.calls[0][1].tools.map((tool: { name: string }) => tool.name)
    ).toEqual(['copy_meal']);
    expect(outcome).toEqual({
      kind: 'action',
      offered: expect.any(Array),
      action: expect.objectContaining({
        kind: 'copyMeal',
        meals: { source: 'breakfast', target: 'breakfast' },
      }),
    });
  });

  it.each([
    ['a plain-text answer', { text: 'Done.', toolCalls: [] }],
    ['unreadable arguments', call('search_food', '{oops')],
    ['a food nobody said', call('search_food', '{"food":"banana"}')],
  ])('still opens an empty food search for %s', async (_label, reply) => {
    mockNativeRequest.mockResolvedValue(reply);

    const outcome = await interpretVoiceCommand('the usual', { now: NOW, tool: 'search_food' });

    expect(outcome).toEqual({
      kind: 'action',
      offered: expect.any(Array),
      action: expect.objectContaining({ kind: 'searchFood', query: '' }),
    });
  });
});

describe('interpretVoiceCommand: how many tools a request offers', () => {
  const NONE = { kind: 'ok', value: { commands: [{ tool: 'none' }] } };

  beforeEach(() => {
    mockRequest.mockResolvedValue(NONE);
    mockNativeRequest.mockResolvedValue({ text: 'Hi', toolCalls: [] });
  });

  async function offeredFor(config: object): Promise<VoiceActionTool[]> {
    mockGetAiConfig.mockResolvedValue(config);
    const outcome = await interpretVoiceCommand(TRANSCRIPT, { now: NOW });

    return outcome.kind === 'rejected' || outcome.kind === 'action' ? outcome.offered : [];
  }

  it('offers all twelve tools to a cloud provider by default', async () => {
    expect(await offeredFor({ provider: 'gemini', apiKey: 'key' })).toEqual(ALL_OFFERED);
  });

  it('offers three tools to the downloaded model without its text model', async () => {
    expect(await offeredFor({ provider: 'on-device', engine: 'gguf' })).toEqual(GGUF_OFFERED);
  });

  it('offers five tools to the downloaded model with its text model', async () => {
    expect(await offeredFor({ provider: 'on-device', engine: 'gguf', textModel: true })).toEqual(
      ALL_OFFERED.slice(0, 5)
    );
  });

  it('offers five tools to a custom local server', async () => {
    expect(await offeredFor({ provider: 'local' })).toEqual(ALL_OFFERED.slice(0, 5));
  });

  it('filters a missing camera before applying the model limit', async () => {
    mockGetSetting.mockResolvedValueOnce('open_camera,go_to,log_weight,add_note,copy_meal');
    mockGetAiConfig.mockResolvedValue({ provider: 'on-device', engine: 'gguf' });

    const outcome = await interpretVoiceCommand(TRANSCRIPT, { now: NOW, hasCamera: false });

    expect(outcome).toEqual({
      kind: 'rejected',
      reason: 'noAction',
      offered: ['log_weight', 'add_note', 'go_to'],
    });
  });

  it('offers the first picks in the order the person chose them, then in native order', async () => {
    mockGetSetting.mockResolvedValueOnce('go_to,log_weight');

    expect(await offeredFor({ provider: 'gemini', apiKey: 'key' })).toEqual([
      'log_weight',
      'go_to',
    ]);
  });
});

describe('interpretVoiceCommand with the voice router', () => {
  const ROUTER_CONFIG = { provider: 'on-device', engine: 'gguf', voiceRouter: true } as const;
  const mockRoute = routeVoiceSentence as jest.Mock;
  const NONE_REPLY = { kind: 'ok', value: { commands: [{ tool: 'none' }] } };

  beforeEach(() => {
    mockRoute.mockReset();
    mockRoute.mockResolvedValue(null);
    mockGetAiConfig.mockResolvedValue(ROUTER_CONFIG);
    mockRequest.mockResolvedValue(NONE_REPLY);
    mockNativeRequest.mockResolvedValue({ text: 'Hi', toolCalls: [] });
  });

  it('rejects as noAction when the router picks none, with every selected tool offered and no request', async () => {
    mockRoute.mockResolvedValue({ label: 'none', probability: 0.9 });

    const outcome = await interpretVoiceCommand(TRANSCRIPT, { now: NOW });

    expect(outcome.kind).toBe('rejected');
    expect(outcome).toMatchObject({ kind: 'rejected', reason: 'noAction' });
    expect((outcome as { offered: VoiceActionTool[] }).offered.length).toBeGreaterThan(3);
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockNativeRequest).not.toHaveBeenCalled();
  });

  it('rejects as cantDetermine when the router picks a tool the selection does not contain', async () => {
    mockGetSetting.mockResolvedValueOnce('copy_meal,log_weight');
    mockRoute.mockResolvedValue({ label: 'open_camera', probability: 0.8 });

    const outcome = await interpretVoiceCommand(TRANSCRIPT, { now: NOW });

    expect(outcome).toMatchObject({ kind: 'rejected', reason: 'cantDetermine' });
    expect(mockRoute).toHaveBeenCalledWith(TRANSCRIPT);
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockNativeRequest).not.toHaveBeenCalled();
  });

  it('turns a routed tool with no slots into its action without a request', async () => {
    mockRoute.mockResolvedValue({ label: 'start_workout', probability: 0.9 });

    const outcome = await interpretVoiceCommand('start my workout', { now: NOW });

    expect(outcome).toMatchObject({
      kind: 'action',
      action: expect.objectContaining({ kind: 'startWorkout' }),
    });
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockNativeRequest).not.toHaveBeenCalled();
  });

  it('asks the model once for only the routed tool and turns its food into a search', async () => {
    const sentence = 'I had a banana';
    mockRoute.mockResolvedValue({ label: 'search_food', probability: 0.9 });
    mockNativeRequest.mockResolvedValue({
      text: '',
      toolCalls: [{ name: 'search_food', arguments: '{"food":"banana"}' }],
    });

    const outcome = await interpretVoiceCommand(sentence, { now: NOW });

    expect(outcome).toMatchObject({
      kind: 'action',
      action: expect.objectContaining({ kind: 'searchFood' }),
    });
    expect(mockNativeRequest).toHaveBeenCalledTimes(1);
    const [, options] = mockNativeRequest.mock.calls[0];
    expect(options.tools.map((tool: { name: string }) => tool.name)).toEqual(['search_food']);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('reads routed body fat from the transcript and asks the model only for the day', async () => {
    const sentence = 'Yesterday my body fat was 21.5 percent';
    mockRoute.mockResolvedValue({ label: 'log_body_fat', probability: 0.9 });
    mockNativeRequest.mockResolvedValue({
      text: '',
      toolCalls: [{ name: 'log_body_fat', arguments: '{"day":"yesterday"}' }],
    });

    await expect(interpretVoiceCommand(sentence, { now: NOW })).resolves.toMatchObject({
      kind: 'action',
      action: { kind: 'logBodyFat', percentage: 21.5, day: new Date(2026, 10, 25) },
    });
    const [, options] = mockNativeRequest.mock.calls[0];
    expect(options.tools.map((tool: { name: string }) => tool.name)).toEqual(['log_body_fat']);
  });

  it('rejects as missingFood when the routed search_food answer has no tool call', async () => {
    mockRoute.mockResolvedValue({ label: 'search_food', probability: 0.9 });
    mockNativeRequest.mockResolvedValue({ text: 'Sure, tell me more.', toolCalls: [] });

    await expect(interpretVoiceCommand(TRANSCRIPT, { now: NOW })).resolves.toMatchObject({
      kind: 'rejected',
      reason: 'missingFood',
    });
    expect(mockNativeRequest).toHaveBeenCalledTimes(1);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('rejects a routed log_weight with no weight word or unit without reading a weight', async () => {
    mockRoute.mockResolvedValue({ label: 'log_weight', probability: 0.9 });
    mockRequest.mockResolvedValue({
      kind: 'ok',
      value: { commands: [{ tool: 'log_weight', weight: '82' }] },
    });

    const outcome = await interpretVoiceCommand('my number is 82', { now: NOW });

    expect(outcome.kind).toBe('rejected');
  });

  it('offers exactly three tools to the model when the router gives no route', async () => {
    mockRoute.mockResolvedValue(null);

    const outcome = await interpretVoiceCommand(TRANSCRIPT, { now: NOW });

    expect(mockRoute).toHaveBeenCalledTimes(1);
    expect(
      outcome.kind === 'rejected' || outcome.kind === 'action' ? outcome.offered : []
    ).toHaveLength(3);
    expect(mockNativeRequest.mock.calls.length + mockRequest.mock.calls.length).toBe(1);
  });

  it('does not call the router when the person picked a tool', async () => {
    mockRequest.mockResolvedValue({
      kind: 'ok',
      value: { commands: [{ tool: 'search_food', food: 'banana' }] },
    });

    await interpretVoiceCommand('I had a banana', { now: NOW, tool: 'search_food' });

    expect(mockRoute).not.toHaveBeenCalled();
  });

  it('does not call the router when voiceRouter is false or absent', async () => {
    mockGetAiConfig.mockResolvedValue({
      provider: 'on-device',
      engine: 'gguf',
      voiceRouter: false,
    });
    await interpretVoiceCommand(TRANSCRIPT, { now: NOW });

    mockGetAiConfig.mockResolvedValue({ provider: 'on-device', engine: 'gguf' });
    await interpretVoiceCommand(TRANSCRIPT, { now: NOW });

    expect(mockRoute).not.toHaveBeenCalled();
  });

  it('rejects with AiCancelledError and makes no request when aborted while routing', async () => {
    const controller = new AbortController();
    mockRoute.mockImplementation(async () => {
      controller.abort();

      return { label: 'search_food', probability: 0.9 };
    });

    await expect(
      interpretVoiceCommand(TRANSCRIPT, { now: NOW, signal: controller.signal })
    ).rejects.toBeInstanceOf(AiCancelledError);
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockNativeRequest).not.toHaveBeenCalled();
  });
});
