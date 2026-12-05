import { type CoachAIConfig, sendCoachMessage } from '../coachAI';
import { loadRoutedCoachContext } from '@/services/coachContext/routedContext';
import { contextCharsFor } from '../providerPolicy';
import { dataBudgetChars } from '@/utils/coachContext/fitBlocks';
import { coachRules } from '@/utils/rules/coach';

const mockCreate = jest.fn();
const mockOnDeviceSend = jest.fn();
const mockLocalSend = jest.fn();

jest.mock('../claude', () => {
  const actual = jest.requireActual('../claude');
  return {
    ...actual,
    buildClaudeClient: jest.fn(() => ({
      messages: { create: (...args: unknown[]) => mockCreate(...args), stream: jest.fn() },
    })),
  };
});
jest.mock('../onDeviceAi', () => ({
  sendOnDeviceMessage: (...args: unknown[]) => mockOnDeviceSend(...args),
  sendOnDeviceStructured: jest.fn(),
  streamOnDeviceMessage: jest.fn(),
}));
const mockChatPrompt = jest.fn().mockResolvedValue({ text: 'SYSTEM', sources: [] });
jest.mock('../onDeviceLocal', () => ({
  sendLocalMessage: (...args: unknown[]) => mockLocalSend(...args),
  streamLocalMessage: jest.fn(),
  sendLocalStructuredRaw: jest.fn(),
}));
jest.mock('../prompts', () => ({
  getNutritionInsightsPrompt: jest.fn().mockResolvedValue('SYSTEM'),
  getChatMessagePromptContent: (...args: unknown[]) => mockChatPrompt(...args),
}));
jest.mock('@/services/coachContext/routedContext', () => ({
  loadRoutedCoachContext: jest.fn(),
}));
jest.mock('../handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/DebugDumpService', () => ({
  DebugDumpService: { logJsonEvent: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn().mockResolvedValue('off') },
}));

const mockRouted = loadRoutedCoachContext as jest.Mock;

const claude: CoachAIConfig = {
  provider: 'claude',
  model: 'claude-opus-5-5',
  apiKey: 'k',
  language: 'en-US',
};

const gguf: CoachAIConfig = {
  provider: 'on-device',
  model: 'on-device',
  language: 'en-US',
  engine: 'gguf',
  vision: true,
} as CoachAIConfig;

const reply = (text: string) => ({
  content: [{ type: 'text', text }],
  stop_reason: 'end_turn',
  usage: { input_tokens: 10, output_tokens: 5 },
});

beforeEach(() => {
  jest.clearAllMocks();
  mockCreate.mockResolvedValue(reply(JSON.stringify({ msg4User: 'ok', remember_me: '' })));
  mockOnDeviceSend.mockResolvedValue(JSON.stringify({ msg4User: 'ok', remember_me: '' }));
  mockLocalSend.mockResolvedValue(JSON.stringify({ msg4User: 'ok', remember_me: '' }));
  mockRouted.mockResolvedValue({
    kind: 'routed',
    text: 'FACTS',
    labels: [],
    shrunk: [],
    dropped: [],
  });
});

describe('cloud chat routing', () => {
  it('asks the router with the raw message and the raw previous user turn, untagged', async () => {
    const at = new Date(2026, 10, 1, 9, 30).getTime();
    const history = [
      { role: 'user' as const, content: 'how was my week', at },
      { role: 'coach' as const, content: 'answer', at: at + 1000 },
    ];

    await sendCoachMessage(claude, history, 'and today?', 'nutrition');

    expect(mockRouted).toHaveBeenCalledTimes(1);
    const input = mockRouted.mock.calls[0][0];
    expect(input.message).toBe('and today?');
    expect(input.previousUserMessage).toBe('how was my week');
    expect(input.message).not.toMatch(/^\[/);
    expect(input.language).toBe('en-US');
    expect(input.conversation).toBe('nutrition');
  });

  it('routes a chat with no context as the general conversation', async () => {
    await sendCoachMessage(claude, [], 'hi');

    expect(mockRouted.mock.calls[0][0].conversation).toBe('general');
  });

  it('budgets the routed text with the cloud fixed prompt size and the context size', async () => {
    await sendCoachMessage(claude, [], 'hi');

    expect(mockRouted.mock.calls[0][0].budgetChars).toBe(
      dataBudgetChars({
        contextChars: contextCharsFor(claude),
        systemPromptChars: coachRules.budget.cloudFixedPromptChars,
      })
    );
  });

  it('passes the routed result to the prompt builder unchanged', async () => {
    await sendCoachMessage(claude, [], 'hi', 'exercise');

    expect(mockChatPrompt).toHaveBeenCalledWith('en-US', undefined, 'exercise', 'claude', {
      excludeWorkoutLogIds: [],
      routed: { kind: 'routed', text: 'FACTS', labels: [], shrunk: [], dropped: [] },
    });
  });

  it('passes a fallback decision through unchanged', async () => {
    mockRouted.mockResolvedValue({ kind: 'fallback' });

    await sendCoachMessage(claude, [], 'hi');

    expect(mockChatPrompt.mock.calls[0][4]).toEqual({
      excludeWorkoutLogIds: [],
      routed: { kind: 'fallback' },
    });
  });

  it('skips the recent-training label for cloud providers, which already hold it', async () => {
    await sendCoachMessage(claude, [], 'hi');

    expect(mockRouted.mock.calls[0][0].skipLabels).toEqual(['recent_training']);
  });

  it('passes no skipped labels on the on-device path', async () => {
    mockRouted.mockResolvedValue({ kind: 'fallback' });

    await sendCoachMessage(gguf, [], 'hi');

    expect(mockRouted.mock.calls[0][0].skipLabels).toBeUndefined();
  });

  it('uses the on-device fixed prompt size for the on-device budget', async () => {
    mockRouted.mockResolvedValue({ kind: 'fallback' });

    await sendCoachMessage(gguf, [], 'hi');

    expect(mockRouted.mock.calls[0][0].budgetChars).toBe(
      dataBudgetChars({
        contextChars: contextCharsFor(gguf),
        systemPromptChars: coachRules.budget.fixedPromptChars,
      })
    );
    expect(mockRouted.mock.calls[0][0].previousUserMessage).toBeNull();
  });
});
