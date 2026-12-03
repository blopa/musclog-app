import type { AiProviderKind } from '@/constants/ai';
import { AI_PROVIDER_STRENGTH } from '@/constants/ai';
import type { ComebackKey } from '@/utils/comeback/comebackCopy';
import type { ComebackAnswers } from '@/utils/comeback/comebackState';

export type ComebackTipAction =
  | 'smartCameraMeal'
  | 'coachTrackMeal'
  | 'myMeals'
  | 'barcodeScan'
  | 'copyDay'
  | 'aiSettings'
  | 'none';

export type ComebackTip = {
  id: string;
  titleKey: ComebackKey;
  descriptionKey: ComebackKey;
  action: ComebackTipAction;
  actionLabelKey?: ComebackKey;
};

export type ComebackRecommendationContext = {
  isAiConfigured: boolean;
  isAiMealPhotoEnabled: boolean;
  aiProvider: AiProviderKind | null;
  hasCamera: boolean;
};

const CAMERA_ACTIONS: ReadonlySet<ComebackTipAction> = new Set(['smartCameraMeal', 'barcodeScan']);

function tip(id: string, action: ComebackTipAction = 'none'): ComebackTip {
  const base = {
    id,
    titleKey: `comeback.tips.${id}.title`,
    descriptionKey: `comeback.tips.${id}.body`,
  } as const;

  return action === 'none'
    ? { ...base, action }
    : { ...base, action, actionLabelKey: `comeback.tips.${id}.action` };
}

function isBasicProvider(ctx: ComebackRecommendationContext): boolean {
  return ctx.aiProvider !== null && AI_PROVIDER_STRENGTH[ctx.aiProvider] === 'basic';
}

function aiTips(ctx: ComebackRecommendationContext): ComebackTip[] {
  if (!ctx.isAiConfigured) {
    return [tip('setupAi', 'aiSettings')];
  }

  const basic = isBasicProvider(ctx);
  const tips: ComebackTip[] = [];
  if (ctx.isAiMealPhotoEnabled) {
    tips.push(tip(basic ? 'snapMealBasic' : 'snapMeal', 'smartCameraMeal'));
  }

  tips.push(tip(basic ? 'describeMealBasic' : 'describeMeal', 'coachTrackMeal'));

  return tips;
}

function recommendationsFor(
  answers: ComebackAnswers,
  ctx: ComebackRecommendationContext
): ComebackTip[] {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (answers.eating) {
    case 'out':
      return [...aiTips(ctx), tip('proteinFirstDish')];
    case 'cook':
      return [tip('savedMeals', 'myMeals'), tip('scanBarcode', 'barcodeScan')];
    case 'mix':
      return [
        tip('sameAsYesterday', 'copyDay'),
        tip('savedMeals', 'myMeals'),
        ...(ctx.isAiConfigured ? aiTips(ctx) : []),
      ];
    case 'varies':
      return [tip('copyPreviousDay', 'copyDay'), ...aiTips(ctx)];
    default:
      return [tip('savedMeals', 'myMeals'), ...aiTips(ctx)];
  }
}

export function comebackRecommendations(
  answers: ComebackAnswers,
  ctx: ComebackRecommendationContext
): ComebackTip[] {
  const tips = recommendationsFor(answers, ctx);

  return ctx.hasCamera ? tips : tips.filter((tip) => !CAMERA_ACTIONS.has(tip.action));
}
