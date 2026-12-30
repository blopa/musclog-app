import { DEFAULT_PROMPT_LANGUAGE, PROMPT_LANGUAGES } from '@/constants/promptLanguages';
import { buildFoodLogInstructions } from '@/utils/aiFoodLog/instructions';
import { buildExternalInstructions } from '@/utils/aiOnboarding/instructions';
import { buildMealPlanPrompt } from '@/utils/mealPlanExchange';
import { isAssistantInstructions } from '@/utils/openLinkInstructions';
import { setPromptLanguage } from '@/utils/promptLanguage';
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

  it.each(PROMPT_LANGUAGES)('recognises every builder written in %s', (language) => {
    setPromptLanguage(language);

    for (const text of [
      buildFoodLogInstructions({ language }),
      buildWorkoutPlanInstructions({ language }),
      buildExternalInstructions({ language }),
      buildMealPlanPrompt(language),
    ]) {
      expect(isAssistantInstructions(text)).toBe(true);
    }

    setPromptLanguage(DEFAULT_PROMPT_LANGUAGE);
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
