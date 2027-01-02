import { formatAppInteger } from 'platework/src/utils/formatAppNumber';

import { SETTINGS } from '@/constants/settingDefinitions';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import { isAreaLockProtected } from '@/utils/appLockState';
import { formatEnergyWithUnitLabel } from '@/utils/energyLabel';
import { foodToday } from '@/utils/foodDay';
import { handleError } from '@/utils/handleError';
import type { LockScreenDetail } from '@/utils/notificationPolicy';
import { nutritionOverviewFigures } from '@/utils/nutritionOverview';

async function readFigures(now: Date) {
  const [isIntuitive, lockScopes, energyUnit] = await Promise.all([
    SettingsService.get(SETTINGS.intuitiveEatingMode),
    SettingsService.get(SETTINGS.appLockScopes),
    SettingsService.get(SETTINGS.energyUnit),
  ]);
  if (isIntuitive || isAreaLockProtected(lockScopes, 'nutrition')) {
    return null;
  }

  const [nutrients, goal] = await Promise.all([
    NutritionService.getDailyNutrients(foodToday(now)),
    NutritionGoalService.getGoalForDate(now),
  ]);
  if (!goal) {
    return null;
  }

  const target = (await NutritionTargetService.resolve(goal, now)) ?? goal;
  const figures = nutritionOverviewFigures({
    consumedCalories: nutrients.calories,
    consumedProtein: nutrients.protein,
    goalCalories: target.totalCalories,
    goalProtein: target.protein,
  });
  if (!figures) {
    return null;
  }

  return { figures, energyUnit };
}

export async function nutritionOverviewBody(
  now: Date,
  lockScreenDetail: LockScreenDetail
): Promise<string> {
  const generic = i18n.t('notifications.types.nutritionOverview.body');
  if (lockScreenDetail === 'minimal') {
    return generic;
  }

  try {
    const result = await readFigures(now);
    if (!result) {
      return generic;
    }

    const locale = i18n.resolvedLanguage ?? i18n.language;

    return i18n.t(`notifications.types.nutritionOverview.${result.figures.key}`, {
      calories: formatEnergyWithUnitLabel(result.figures.calories, result.energyUnit),
      protein: formatAppInteger(locale, result.figures.protein),
    });
  } catch (error) {
    handleError(error, 'nutritionOverviewBody', { showSnackbar: false });

    return generic;
  }
}
