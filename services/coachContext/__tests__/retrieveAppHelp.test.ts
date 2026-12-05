import { type AppHelpCorpus, appHelpCorpus } from '@/services/coachContext/bundledData';
import { retrieveAppHelp } from '@/services/coachContext/retrieveAppHelp';
import type { RetrieveRequest } from '@/utils/coachContext/types';

const corpus: AppHelpCorpus = {
  snippets: [
    { id: 'help-diary', text: 'The food diary logs meals by type.' },
    { id: 'help-rest', text: 'Rest timers start when a set is completed.' },
    { id: 'help-review', text: 'Weekly Review is opened from Home.' },
  ],
  index: {
    dim: 2,
    ids: ['help-diary', 'help-rest', 'help-review'],
    data: new Float32Array([1, 0, 0.9, 0.1, 0, 1]),
  },
};

function request(embedding: readonly number[] | null): RetrieveRequest {
  return {
    message: 'how do rest timers work',
    language: 'en-US',
    now: new Date(2026, 11, 4),
    units: 'metric',
    date: null,
    exercise: null,
    embedding,
    leavesDevice: false,
  };
}

afterEach(() => {
  appHelpCorpus.setForTests(undefined);
});

describe('retrieveAppHelp', () => {
  it('returns null without an embedding', async () => {
    appHelpCorpus.setForTests(corpus);

    await expect(retrieveAppHelp(request(null))).resolves.toBeNull();
  });

  it('returns null when no corpus is loaded', async () => {
    await expect(retrieveAppHelp(request([1, 0]))).resolves.toBeNull();
  });

  it('returns null when nothing clears the minimum score', async () => {
    appHelpCorpus.setForTests(corpus);

    await expect(retrieveAppHelp(request([-1, 0]))).resolves.toBeNull();
  });

  it('gives the long form every hit above the minimum and the short form only the best', async () => {
    appHelpCorpus.setForTests(corpus);

    const block = await retrieveAppHelp(request([1, 0]));

    expect(block).toEqual({
      short:
        'How the Musclog app works (help text from the app):\n- The food diary logs meals by type.',
      long: [
        'How the Musclog app works (help text from the app):',
        '- The food diary logs meals by type.',
        '- Rest timers start when a set is completed.',
      ].join('\n'),
      sources: {
        short: { kind: 'appHelp', count: 1 },
        long: { kind: 'appHelp', count: 2 },
      },
    });
  });
});
