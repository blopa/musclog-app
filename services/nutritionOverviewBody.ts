import { SETTINGS } from '@/constants/settingDefinitions';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import { isAreaLockProtected } from '@/utils/appLockState';
import { formatEnergyWithUnitLabel } from '@/utils/energyLabel';
import { formatAppInteger } from '@/utils/formatAppNumber';
import { handleError } from '@/utils/handleError';
import type { LockScreenDetail } from '@/utils/notificationPolicy';
import { nutritionOverviewFigures } from '@/utils/nutritionOverview';

async function readFigures(now: Date) {
  const [isIntuitive, lockScopes] = await Promise.all([
    SettingsService.get(SETTINGS.intuitiveEatingMode),
    SettingsService.get(SETTINGS.appLockScopes),
  ]);
  if (isIntuitive || isAreaLockProtected(lockScopes, 'nutrition')) {
    return null;
  }

  const [nutrients, goal] = await Promise.all([
    NutritionService.getDailyNutrients(now),
    NutritionGoalService.getGoalForDate(now),
  ]);
  if (!goal) {
    return null;
  }

  const target = (await NutritionTargetService.resolve(goal, now)) ?? goal;

  return nutritionOverviewFigures({
    consumedCalories: nutrients.calories,
    consumedProtein: nutrients.protein,
    goalCalories: target.totalCalories,
    goalProtein: target.protein,
  });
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
    const figures = await readFigures(now);
    if (!figures) {
      return generic;
    }

    const locale = i18n.resolvedLanguage ?? i18n.language;
    const energyUnit = await SettingsService.get(SETTINGS.energyUnit);

    return i18n.t(`notifications.types.nutritionOverview.${figures.key}`, {
      calories: formatEnergyWithUnitLabel(figures.calories, energyUnit),
      protein: formatAppInteger(locale, figures.protein),
    });
  } catch (error) {
    handleError(error, 'nutritionOverviewBody', { showSnackbar: false });

    return generic;
  }
}
