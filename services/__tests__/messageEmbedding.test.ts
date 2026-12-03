import { embedWithVoiceRouter } from '@/services/localModels/llamaRuntime';
import { embedMessage, resetMessageEmbeddingForTests } from '@/services/messageEmbedding';
import { reportAiEvent } from '@/utils/aiTelemetry';
import { handleError } from '@/utils/handleError';
import { VOICE_ROUTER_HEAD, voiceRouterInput } from '@/utils/voiceCommand/router';

jest.mock('@/services/localModels/llamaRuntime', () => ({
  embedWithVoiceRouter: jest.fn(),
}));
jest.mock('@/utils/aiTelemetry', () => ({ reportAiEvent: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const embed = embedWithVoiceRouter as jest.MockedFunction<typeof embedWithVoiceRouter>;
const reference = VOICE_ROUTER_HEAD.reference.embedding;
const MESSAGE = 'how much protein today';

beforeEach(() => {
  jest.clearAllMocks();
  resetMessageEmbeddingForTests();
});

describe('embedMessage', () => {
  it('asks for the message and the reference on the first call', async () => {
    embed.mockResolvedValueOnce([reference, reference]);

    const vector = await embedMessage(MESSAGE);

    expect(embed).toHaveBeenCalledWith([
      voiceRouterInput(MESSAGE),
      voiceRouterInput(VOICE_ROUTER_HEAD.reference.text),
    ]);
    expect(vector).toEqual(reference);
  });

  it('makes no encoder call for a text it already embedded', async () => {
    embed.mockResolvedValueOnce([reference, reference]);
    await embedMessage(MESSAGE);
    embed.mockClear();

    expect(await embedMessage(MESSAGE)).toEqual(reference);
    expect(embed).not.toHaveBeenCalled();
  });

  it('evicts the oldest text after four others', async () => {
    embed.mockResolvedValueOnce([reference, reference]);
    await embedMessage(MESSAGE);
    for (const other of ['one', 'two', 'three', 'four']) {
      embed.mockResolvedValueOnce([reference]);
      await embedMessage(other);
    }
    embed.mockClear();
    embed.mockResolvedValueOnce([reference]);

    await embedMessage(MESSAGE);

    expect(embed).toHaveBeenCalledWith([voiceRouterInput(MESSAGE)]);
  });

  it('shares one encoder call between concurrent callers for the same text', async () => {
    embed.mockResolvedValueOnce([reference, reference]);

    const [first, second] = await Promise.all([embedMessage(MESSAGE), embedMessage(MESSAGE)]);

    expect(embed).toHaveBeenCalledTimes(1);
    expect(first).toEqual(reference);
    expect(second).toEqual(reference);
  });

  it('does not cache a null result and asks for the reference again', async () => {
    embed.mockResolvedValueOnce(null);

    expect(await embedMessage(MESSAGE)).toBeNull();

    embed.mockResolvedValueOnce([reference, reference]);
    expect(await embedMessage(MESSAGE)).toEqual(reference);
    expect(embed).toHaveBeenLastCalledWith([
      voiceRouterInput(MESSAGE),
      voiceRouterInput(VOICE_ROUTER_HEAD.reference.text),
    ]);
  });

  it('reports a mismatched reference once, returns null, and stops calling the runtime', async () => {
    embed.mockResolvedValueOnce([reference, []]);

    expect(await embedMessage(MESSAGE)).toBeNull();
    expect(reportAiEvent).toHaveBeenCalledTimes(1);
    expect(reportAiEvent).toHaveBeenCalledWith(
      'voice-router-mismatch',
      expect.objectContaining({ platform: expect.any(String) })
    );

    embed.mockClear();
    expect(await embedMessage('another message')).toBeNull();
    expect(embed).not.toHaveBeenCalled();
  });

  it('returns null when the runtime throws, handles the error, and tries again next time', async () => {
    const failure = new Error('runtime down');
    embed.mockRejectedValueOnce(failure);

    await expect(embedMessage(MESSAGE)).resolves.toBeNull();
    expect(handleError).toHaveBeenCalledWith(failure, 'messageEmbedding.embed', {
      showSnackbar: false,
    });

    embed.mockResolvedValueOnce([reference, reference]);
    expect(await embedMessage(MESSAGE)).toEqual(reference);
    expect(embed).toHaveBeenCalledTimes(2);
  });
});
