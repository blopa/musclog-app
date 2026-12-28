import { buildFoodLogInstructions } from '@/utils/aiFoodLog/instructions';
import { buildExternalInstructions } from '@/utils/aiOnboarding/instructions';
import { buildMealPlanPrompt } from '@/utils/mealPlanExchange';
import { isAssistantInstructions } from '@/utils/openLinkInstructions';
import { buildWorkoutPlanInstructions } from '@/utils/aiWorkoutPlan/instructions';

describe('isAssistantInstructions', () => {
  it.each([
    ['food log', () => buildFoodLogInstructions({ language: 'en-US' })],
    ['workout plan', () => buildWorkoutPlanInstructions({ language: 'en-US' })],
    ['setup', () => buildExternalInstructions({ language: 'en-US' })],
    ['meal plan', () => buildMealPlanPrompt('en-US')],
  ])('recognises the %s prompt builder output', (_name, build) => {
    expect(isAssistantInstructions(build())).toBe(true);
  });

  it('is false for a JSON document', () => {
    expect(isAssistantInstructions(JSON.stringify({ schema: 'musclog-food-log', meals: [] }))).toBe(
      false
    );
  });

  it('is false for an assistant reply that carries a link', () => {
    expect(
      isAssistantInstructions(
        'Here is your plan: [Open in Musclog](https://musclog.app/open#food=%7B%7D)'
      )
    ).toBe(false);
  });

  it('is false for empty text', () => {
    expect(isAssistantInstructions('')).toBe(false);
  });
});
