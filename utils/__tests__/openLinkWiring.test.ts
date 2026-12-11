import { readFileSync } from 'fs';
import { join } from 'path';

const read = (path: string) => readFileSync(join(__dirname, '..', '..', path), 'utf8');

describe('open link wiring', () => {
  it.each([
    [
      'app/app/(tabs)/workout/workouts.tsx',
      "useIncomingOpenLink(\n    'workout'",
      '<ExternalWorkoutPlanModal',
      'incoming=',
    ],
    [
      'app/app/(tabs)/nutrition/food.tsx',
      "useIncomingOpenLink(\n    'food'",
      '<AddFoodSheetModals',
      'incomingFoodLog=',
    ],
    [
      'app/app/(tabs)/nutrition/food.tsx',
      "useIncomingOpenLink('share'",
      '<ShareLinkImportModal',
      'incoming=',
    ],
  ])(
    '%s holds the payload above its lock gate and gives it to the modal',
    (path, hook, modal, prop) => {
      const source = read(path);
      const hookAt = source.indexOf(hook);
      const gateAt = source.indexOf('<AreaLockGate');
      const modalAt = source.indexOf(modal);

      expect(hookAt).toBeGreaterThan(-1);
      expect(gateAt).toBeGreaterThan(hookAt);
      expect(modalAt).toBeGreaterThan(gateAt);
      expect(source.slice(modalAt, modalAt + 400)).toContain(prop);
    }
  );
});
