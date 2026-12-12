import { readFileSync } from 'fs';
import { join } from 'path';

const modal = readFileSync(join(__dirname, '..', 'modals', 'AddFoodModal.tsx'), 'utf8');

describe('Add food sheet layout', () => {
  it('uses a wrapping chip row without fixed widths or meal tiles', () => {
    expect(modal).toContain('flex-row flex-wrap');
    expect(modal).toContain('<Chip');
    expect(modal).not.toMatch(/(?:min|max)?[Ww]idth\s*[:=]/);
    expect(modal).not.toContain('MealTypeButton');
  });
});
