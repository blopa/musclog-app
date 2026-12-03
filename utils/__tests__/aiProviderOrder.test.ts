import { AI_PROVIDER_KINDS, type AiProviderKind } from '@/constants/ai';
import {
  isDefaultAiProviderOrder,
  moveAiProvider,
  parseAiProviderOrder,
  serializeAiProviderOrder,
  usableProvidersInOrder,
} from '@/utils/aiProviderOrder';

const allUsable = Object.fromEntries(AI_PROVIDER_KINDS.map((kind) => [kind, true])) as Record<
  AiProviderKind,
  boolean
>;

describe('parseAiProviderOrder', () => {
  it('returns the default order for an empty string', () => {
    expect(parseAiProviderOrder('')).toEqual([...AI_PROVIDER_KINDS]);
  });

  it('drops unknown names and duplicates, keeping the first occurrence', () => {
    expect(parseAiProviderOrder('claude,nope,claude,hosted,hosted')).toEqual([
      'claude',
      'hosted',
      'gateway',
      'on-device',
      'local',
      'gemini',
      'openai',
    ]);
  });

  it('appends kinds missing from the string in default order', () => {
    expect(parseAiProviderOrder('openai,gemini')).toEqual([
      'openai',
      'gemini',
      'hosted',
      'gateway',
      'on-device',
      'local',
      'claude',
    ]);
  });

  it('trims whitespace around each name', () => {
    expect(parseAiProviderOrder('  local ,  gateway  ')).toEqual([
      'local',
      'gateway',
      'hosted',
      'on-device',
      'gemini',
      'openai',
      'claude',
    ]);
  });

  it('ignores an unknown string entirely and returns the default order', () => {
    expect(parseAiProviderOrder('foo,bar')).toEqual([...AI_PROVIDER_KINDS]);
  });
});

describe('serializeAiProviderOrder', () => {
  it('round-trips through parse', () => {
    const order = parseAiProviderOrder('claude,local,hosted');

    expect(parseAiProviderOrder(serializeAiProviderOrder(order))).toEqual(order);
  });

  it('writes a comma-separated list with every kind once', () => {
    const serialized = serializeAiProviderOrder(['claude', 'hosted']);

    expect(serialized.split(',')).toEqual([
      'claude',
      'hosted',
      'gateway',
      'on-device',
      'local',
      'gemini',
      'openai',
    ]);
  });
});

describe('moveAiProvider', () => {
  const order: readonly AiProviderKind[] = ['hosted', 'gateway', 'on-device'];

  it('swaps a kind with its neighbour above', () => {
    expect(moveAiProvider(order, 'gateway', -1, order)).toEqual(['gateway', 'hosted', 'on-device']);
  });

  it('swaps a kind with its neighbour below', () => {
    expect(moveAiProvider(order, 'gateway', 1, order)).toEqual(['hosted', 'on-device', 'gateway']);
  });

  it('returns the same array when moving the first kind up', () => {
    expect(moveAiProvider(order, 'hosted', -1, order)).toBe(order);
  });

  it('returns the same array when moving the last kind down', () => {
    expect(moveAiProvider(order, 'on-device', 1, order)).toBe(order);
  });

  it('returns the same array for a kind that is not shown', () => {
    expect(moveAiProvider(order, 'claude', 1, order)).toBe(order);
  });

  it('moves past the next shown kind, not the next stored one', () => {
    const full: readonly AiProviderKind[] = ['hosted', 'gateway', 'on-device', 'local', 'gemini'];

    expect(moveAiProvider(full, 'hosted', 1, ['hosted', 'local'])).toEqual([
      'gateway',
      'on-device',
      'local',
      'hosted',
      'gemini',
    ]);
    expect(moveAiProvider(full, 'gemini', -1, ['local', 'gemini'])).toEqual([
      'hosted',
      'gateway',
      'on-device',
      'gemini',
      'local',
    ]);
  });

  it('does not mutate the input array', () => {
    const copy = [...order];
    moveAiProvider(order, 'gateway', -1, order);

    expect(order).toEqual(copy);
  });
});

describe('usableProvidersInOrder', () => {
  it('keeps only usable kinds and preserves their order', () => {
    const usable = { ...allUsable, hosted: false, local: false, claude: true };
    const order: readonly AiProviderKind[] = ['claude', 'hosted', 'local', 'gemini'];

    expect(usableProvidersInOrder(order, usable)).toEqual(['claude', 'gemini']);
  });

  it('returns an empty list when nothing is usable', () => {
    const none = Object.fromEntries(AI_PROVIDER_KINDS.map((kind) => [kind, false])) as Record<
      AiProviderKind,
      boolean
    >;

    expect(usableProvidersInOrder([...AI_PROVIDER_KINDS], none)).toEqual([]);
  });
});

describe('isDefaultAiProviderOrder', () => {
  it('is true for the default order', () => {
    expect(isDefaultAiProviderOrder([...AI_PROVIDER_KINDS])).toBe(true);
  });

  it('is false once any two kinds are swapped', () => {
    expect(
      isDefaultAiProviderOrder(
        moveAiProvider([...AI_PROVIDER_KINDS], 'gateway', -1, AI_PROVIDER_KINDS)
      )
    ).toBe(false);
  });
});
