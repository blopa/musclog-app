import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8').replace(/\s+/g, ' ');

const AI_MEAL_REVIEW_SURFACES = [
  'components/modals/SmartCameraModal.tsx',
  'components/modals/CoachModal.tsx',
  'components/modals/VoiceCommandModal.tsx',
  'components/modals/ExternalFoodLogModal.tsx',
] as const;

const LOGGING_SCREENS: readonly [file: string, amountControl: string][] = [
  ['components/modals/LogMealModal.tsx', '<ServingSizeSelector'],
  ['components/modals/FoodMealTrackingDetailsModal.tsx', '<TrackedAmountInput'],
];

const FIELD_ORDER = ['<AiOutputNotice', '<FilterTabs', '<DatePickerInput', '<TimePickerInput'];

describe('AI food reviews share one logging screen', () => {
  it.each(AI_MEAL_REVIEW_SURFACES)('%s reviews an AI meal estimate in LogMealModal', (file) => {
    const source = read(file);

    expect(source).toContain('<LogMealModal');
    expect(source).not.toContain('<IngredientReviewList');
  });

  it.each(LOGGING_SCREENS)(
    '%s lays out the AI notice, amount, meal type, date and time in the same order',
    (file, amountControl) => {
      const source = read(file);
      const order = [FIELD_ORDER[0], amountControl, ...FIELD_ORDER.slice(1)].map((marker) =>
        source.indexOf(marker)
      );

      expect(order.every((index) => index >= 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    }
  );
});
