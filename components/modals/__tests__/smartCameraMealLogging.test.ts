import { readFileSync } from 'fs';
import { join } from 'path';

const source = readFileSync(join(__dirname, '..', 'SmartCameraModal.tsx'), 'utf8').replace(
  /\s+/g,
  ' '
);

describe('SmartCameraModal logs an estimated meal food by food', () => {
  it('goes through the camera session, never building the diary rows itself', () => {
    expect(source).toContain('meal.logReview(data)');
    expect(source).not.toContain('NutritionService.logCustomMeal');
    expect(source).not.toContain('groupId: randomUUID()');
  });

  it('lets a failed save reach the review modal, which keeps the estimate and says why', () => {
    expect(source).toMatch(
      /const handleLogMeal = [^{]*\{ await meal\.logReview\(data\); showSnackbar\(/
    );
    expect(source).not.toContain('mealLoggingFailed');
  });
});

describe('SmartCameraModal meal type', () => {
  it('never assumes a fixed meal', () => {
    expect(source).not.toMatch(/useState<MealType>\('/);
  });

  it('hands the camera meal type to the estimate review', () => {
    expect(source).toMatch(/<LogMealModal .*?initialMealType=\{mealTypeForLog\}/);
  });
});
