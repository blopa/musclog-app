import { per100gDisplayAmount } from '@/utils/foodDescriptionAmount';

describe('per100gDisplayAmount', () => {
  it('states 100 g as 100 in metric', () => {
    expect(per100gDisplayAmount('metric', 'en-us')).toBe('100');
  });

  it('states 100 g as 3.5 oz in imperial with an English separator', () => {
    expect(per100gDisplayAmount('imperial', 'en-us')).toBe('3.5');
  });

  it('uses the German decimal comma in imperial', () => {
    expect(per100gDisplayAmount('imperial', 'de-de')).toBe('3,5');
  });
});
