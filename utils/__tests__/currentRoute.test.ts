import { getCurrentRoute, setCurrentRoute } from '../currentRoute';

describe('currentRoute', () => {
  it('is unknown until the router reports a route', () => {
    expect(getCurrentRoute()).toBe('unknown');
  });

  it('joins the route segments', () => {
    setCurrentRoute(['app', '(tabs)', 'nutrition', 'food']);

    expect(getCurrentRoute()).toBe('app/(tabs)/nutrition/food');
  });

  it('names the root when there are no segments', () => {
    setCurrentRoute([]);

    expect(getCurrentRoute()).toBe('root');
  });

  it('keeps the tag short', () => {
    setCurrentRoute(['a'.repeat(300)]);

    expect(getCurrentRoute()).toHaveLength(120);
  });
});
