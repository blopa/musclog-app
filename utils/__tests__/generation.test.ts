import { createGeneration } from '../generation';

describe('createGeneration', () => {
  it('treats only the latest begun token as current', () => {
    const generation = createGeneration();
    const first = generation.begin();
    const second = generation.begin();

    expect(generation.isCurrent(first)).toBe(false);
    expect(generation.isCurrent(second)).toBe(true);
  });

  it('invalidates every issued token', () => {
    const generation = createGeneration();
    const token = generation.begin();
    generation.invalidate();

    expect(generation.isCurrent(token)).toBe(false);
  });

  it('exposes the current token without starting a new one', () => {
    const generation = createGeneration();
    const token = generation.begin();

    expect(generation.current()).toBe(token);
    expect(generation.isCurrent(token)).toBe(true);
  });
});
