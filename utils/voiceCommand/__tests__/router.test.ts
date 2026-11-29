import {
  matchesVoiceRouterReference,
  routeFromEmbedding,
  VOICE_ROUTER_HEAD,
  VOICE_ROUTER_MAX_CHARS,
  type VoiceRouterHead,
  voiceRouterInput,
} from '@/utils/voiceCommand/router';

/** A three-dimensional head: small enough to check every number by hand. */
function syntheticHead(overrides: Partial<VoiceRouterHead> = {}): VoiceRouterHead {
  return {
    encoder: { prefix: 'query: ', gguf: 'encoder.gguf', ggufBytes: 0, ggufSha256: '' },
    classes: ['copy_meal', 'go_to', 'none'],
    weights: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    bias: [0, 0, 0],
    reference: { text: 'reference', embedding: [1, 0, 0] },
    ...overrides,
  };
}

describe('voiceRouterInput', () => {
  it('adds the encoder prefix to the trimmed sentence', () => {
    expect(voiceRouterInput('  log my lunch  ', syntheticHead())).toBe('query: log my lunch');
  });

  it('cuts a long sentence to the maximum length after the prefix is removed', () => {
    const head = syntheticHead();
    const input = voiceRouterInput('a'.repeat(VOICE_ROUTER_MAX_CHARS + 50), head);

    expect(input).toBe(`query: ${'a'.repeat(VOICE_ROUTER_MAX_CHARS)}`);
  });
});

describe('matchesVoiceRouterReference', () => {
  const head = syntheticHead();

  it('accepts the reference embedding itself and a scaled copy of it', () => {
    expect(matchesVoiceRouterReference([1, 0, 0], head)).toBe(true);
    expect(matchesVoiceRouterReference([3, 0, 0], head)).toBe(true);
  });

  it('rejects an embedding of the wrong length', () => {
    expect(matchesVoiceRouterReference([1, 0], head)).toBe(false);
  });

  it('rejects all zeros', () => {
    expect(matchesVoiceRouterReference([0, 0, 0], head)).toBe(false);
  });

  it('rejects a NaN', () => {
    expect(matchesVoiceRouterReference([Number.NaN, 0, 0], head)).toBe(false);
  });

  it('rejects an orthogonal vector', () => {
    expect(matchesVoiceRouterReference([0, 1, 0], head)).toBe(false);
  });
});

describe('routeFromEmbedding', () => {
  it('picks the class with the highest weights dot input plus bias, with its softmax share', () => {
    const head = syntheticHead({ bias: [0, 0.5, 0] });
    // x = [1, 0, 0] -> scores [1, 0.5, 0]: copy_meal wins.
    const route = routeFromEmbedding([1, 0, 0], head);
    const expected = Math.exp(1) / (Math.exp(1) + Math.exp(0.5) + Math.exp(0));

    expect(route?.label).toBe('copy_meal');
    expect(route?.probability).toBeCloseTo(expected, 12);
  });

  it('gives the same answer when the input is scaled, because it is normalised first', () => {
    const head = syntheticHead({ bias: [0, 0.5, 0] });

    expect(routeFromEmbedding([7, 0, 0], head)).toEqual(routeFromEmbedding([1, 0, 0], head));
  });

  it('returns null for an embedding of the wrong length', () => {
    expect(routeFromEmbedding([1, 0], syntheticHead())).toBeNull();
  });

  it('returns null for a zero vector', () => {
    expect(routeFromEmbedding([0, 0, 0], syntheticHead())).toBeNull();
  });

  it('returns null when the winning class is neither a voice tool nor none', () => {
    const head = syntheticHead({ classes: ['copy_meal', 'bogus', 'none'] });

    expect(routeFromEmbedding([0, 1, 0], head)).toBeNull();
  });

  it('masks argmax and softmax to allowedLabels when provided', () => {
    const head = syntheticHead({ bias: [0, 0.5, 0] });
    // x = [1, 0, 0] -> scores [1, 0.5, 0], but copy_meal is disallowed so go_to wins over none.
    const route = routeFromEmbedding([1, 0, 0], head, ['go_to', 'none']);
    const expected = Math.exp(0.5) / (Math.exp(0.5) + Math.exp(0));

    expect(route?.label).toBe('go_to');
    expect(route?.probability).toBeCloseTo(expected, 12);
  });

  it('returns null when no allowed label exists in head.classes', () => {
    const head = syntheticHead();

    expect(routeFromEmbedding([1, 0, 0], head, ['start_workout'])).toBeNull();
    expect(routeFromEmbedding([1, 0, 0], head, [])).toBeNull();
  });
});

describe('the shipped head', () => {
  it('routes its own reference sentence to start_workout with probability above 0.9', () => {
    const route = routeFromEmbedding(VOICE_ROUTER_HEAD.reference.embedding);

    expect(route?.label).toBe('start_workout');
    expect(route?.probability).toBeGreaterThan(0.9);
  });
});
