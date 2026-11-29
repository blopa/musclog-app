import { DEFAULT_LOCAL_MODEL, LOCAL_MODELS } from '@/constants/localModels';
import { isPublishedModel } from '@/utils/localModels/install';

describe('local model manifest', () => {
  it.each(LOCAL_MODELS.map((model) => [model.id, model] as const))(
    '%s is pinned and complete',
    (_id, model) => {
      expect(model.revision).toMatch(/^[0-9a-f]{40}$/);
      expect(model.files.filter((file) => file.role === 'model' && !file.optional)).toHaveLength(1);
      for (const file of model.files) {
        expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
        expect(file.bytes).toBeGreaterThan(1_000_000);
        expect(file.path).toMatch(/\.gguf$/);
      }

      expect(model.languages).toContain('en');
      expect(model.licenseName).not.toBe('');

      const { temperature, minP, repeatPenalty } = model.textSampling;
      expect(temperature).toBeGreaterThan(0);
      expect(temperature).toBeLessThanOrEqual(1);
      expect(minP).toBeGreaterThanOrEqual(0);
      expect(minP).toBeLessThan(1);
      expect(repeatPenalty).toBeGreaterThanOrEqual(1);
      expect(repeatPenalty).toBeLessThanOrEqual(2);
    }
  );

  it("uses the model card's recommended text sampling for the default model", () => {
    expect(DEFAULT_LOCAL_MODEL.textSampling).toEqual({
      temperature: 0.1,
      minP: 0.15,
      repeatPenalty: 1.05,
    });
  });
});

describe('isPublishedModel', () => {
  const HEX40 = 'a'.repeat(40);

  it('is true for a repository with an owner and a 40-character hex revision', () => {
    expect(isPublishedModel({ repo: 'a/b', revision: HEX40 })).toBe(true);
  });

  it.each([
    ['an empty repository', { repo: '', revision: HEX40 }],
    ['a repository without a slash', { repo: 'model', revision: HEX40 }],
    ['an empty revision', { repo: 'a/b', revision: '' }],
    ['a branch name as revision', { repo: 'a/b', revision: 'main' }],
    ['a 39-character revision', { repo: 'a/b', revision: 'a'.repeat(39) }],
  ])('is false for %s', (_label, manifest) => {
    expect(isPublishedModel(manifest)).toBe(false);
  });
});
