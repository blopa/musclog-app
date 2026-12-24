import { readFileSync } from 'fs';
import { join } from 'path';

const modal = readFileSync(join(__dirname, '..', 'modals', 'AddFoodModal.tsx'), 'utf8');

describe('Add food sheet layout', () => {
  it('uses the shared one-row meal type tabs without fixed widths or meal tiles', () => {
    expect(modal).toContain('<MealTypeChipRow');
    expect(modal).not.toContain('<Chip');
    expect(modal).not.toMatch(/(?:min|max)?[Ww]idth\s*[:=]/);
    expect(modal).not.toContain('MealTypeButton');
  });
});
