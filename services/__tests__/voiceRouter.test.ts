import { embedWithVoiceRouter } from '@/services/localModels/llamaRuntime';
import { reportAiEvent } from '@/utils/aiTelemetry';
import { handleError } from '@/utils/handleError';
import { resetVoiceRouterForTests, routeVoiceSentence } from '@/services/voiceRouter';
import { VOICE_ROUTER_HEAD, voiceRouterInput } from '@/utils/voiceCommand/router';

jest.mock('@/services/localModels/llamaRuntime', () => ({
  embedWithVoiceRouter: jest.fn(),
}));
jest.mock('@/utils/aiTelemetry', () => ({ reportAiEvent: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const embed = embedWithVoiceRouter as jest.MockedFunction<typeof embedWithVoiceRouter>;
const reference = VOICE_ROUTER_HEAD.reference.embedding;
const SENTENCE = 'start my leg day';

beforeEach(() => {
  jest.clearAllMocks();
  resetVoiceRouterForTests();
});

describe('routeVoiceSentence', () => {
  it('asks for the sentence and the reference on the first call and returns the route', async () => {
    embed.mockResolvedValueOnce([reference, reference]);

    const route = await routeVoiceSentence(SENTENCE);

    expect(embed).toHaveBeenCalledWith([
      voiceRouterInput(SENTENCE),
      voiceRouterInput(VOICE_ROUTER_HEAD.reference.text),
    ]);
    expect(route?.label).toBe('start_workout');
  });

  it('asks only for the sentence on later calls', async () => {
    embed.mockResolvedValueOnce([reference, reference]);
    await routeVoiceSentence(SENTENCE);
    embed.mockResolvedValueOnce([reference]);

    const route = await routeVoiceSentence(SENTENCE);

    expect(embed).toHaveBeenLastCalledWith([voiceRouterInput(SENTENCE)]);
    expect(route?.label).toBe('start_workout');
  });

  it('returns null when the runtime gives nothing, and checks the reference again next time', async () => {
    embed.mockResolvedValueOnce(null);

    expect(await routeVoiceSentence(SENTENCE)).toBeNull();

    embed.mockResolvedValueOnce([reference, reference]);
    await routeVoiceSentence(SENTENCE);

    expect(embed).toHaveBeenLastCalledWith([
      voiceRouterInput(SENTENCE),
      voiceRouterInput(VOICE_ROUTER_HEAD.reference.text),
    ]);
  });

  it('reports a mismatched reference, returns null, and stops calling the runtime', async () => {
    embed.mockResolvedValueOnce([reference, []]);

    expect(await routeVoiceSentence(SENTENCE)).toBeNull();
    expect(reportAiEvent).toHaveBeenCalledWith(
      'voice-router-mismatch',
      expect.objectContaining({ platform: expect.any(String) })
    );

    embed.mockClear();
    expect(await routeVoiceSentence(SENTENCE)).toBeNull();
    expect(embed).not.toHaveBeenCalled();
  });

  it('never rejects: a runtime failure returns null, is handled, and the next call tries again', async () => {
    const failure = new Error('runtime down');
    embed.mockRejectedValueOnce(failure);

    await expect(routeVoiceSentence(SENTENCE)).resolves.toBeNull();
    expect(handleError).toHaveBeenCalledWith(failure, 'voiceRouter.route', {
      showSnackbar: false,
    });

    embed.mockResolvedValueOnce([reference, reference]);
    const route = await routeVoiceSentence(SENTENCE);

    expect(embed).toHaveBeenCalledTimes(2);
    expect(route?.label).toBe('start_workout');
  });

  it('masks predictions to offered tools plus none when offered is provided', async () => {
    embed.mockResolvedValueOnce([reference, reference]);

    const route = await routeVoiceSentence(SENTENCE, ['copy_meal', 'go_to']);

    expect(['copy_meal', 'go_to', 'none']).toContain(route?.label);

    embed.mockResolvedValueOnce([reference]);
    const noneOnly = await routeVoiceSentence(SENTENCE, []);

    expect(noneOnly?.label).toBe('none');
  });
});
