import { SHARED_FOOD_PROVIDERS, sharedFoodId } from '@/utils/cloud/sharedFoods';

describe('sharedFoodId', () => {
  it.each(SHARED_FOOD_PROVIDERS)('prefixes a %s id with its provider', (provider) => {
    expect(sharedFoodId(provider, '123')).toBe(`${provider}:123`);
  });

  it('does not repeat a prefix the external id already has', () => {
    expect(sharedFoodId('cnf', 'cnf:123')).toBe('cnf:123');
  });

  it.each(['user', 'ai', 'unknown', '', null, undefined])('is null for the source %s', (source) => {
    expect(sharedFoodId(source, '123')).toBeNull();
  });

  it.each(['', null, undefined])('is null for the external id %s', (externalId) => {
    expect(sharedFoodId('usda', externalId)).toBeNull();
  });

  it.each(['a b', 'a/b', 'a:b', 'é', 'x'.repeat(65)])('is null for the id %s', (externalId) => {
    expect(sharedFoodId('usda', externalId)).toBeNull();
  });

  it('accepts an id of 64 characters', () => {
    expect(sharedFoodId('usda', 'x'.repeat(64))).toBe(`usda:${'x'.repeat(64)}`);
  });
});
