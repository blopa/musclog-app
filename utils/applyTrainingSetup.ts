import i18n from 'i18next';

import { SETTINGS } from '@/constants/settingDefinitions';
import { type TrackingFocus } from '@/constants/trackingFocus';
import type { LiftingExperience } from '@/database/models/User';
import { GymService } from '@/database/services/GymService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserService } from '@/database/services/UserService';
import { localDayStartMs } from '@/utils/calendarDate';
import { startedState } from '@/utils/comeback/comebackTransitions';
import { defaultBarWeightKg, defaultPlates, defaultWeightIncrementKg } from '@/utils/gym';
import {
  equipmentForLocation,
  type TrainingLocation,
  type TrainingSetupData,
} from '@/utils/onboardingTraining';

export async function applyTrainingSetup(
  data: TrainingSetupData,
  focus: TrackingFocus
): Promise<void> {
  await SettingsService.set(SETTINGS.workoutAutonomy, data.autonomy);
  await ensureGymForLocation(data.location);
  if (data.comingBack) {
    await startOnboardingComeback(data, focus);
  }
}

export async function applyQuickTraining(
  data: TrainingSetupData,
  experience: LiftingExperience,
  focus: TrackingFocus
): Promise<void> {
  await applyTrainingSetup(data, focus);
  if (await UserService.getCurrentUser()) {
    await UserService.updateUserProfile({ liftingExperience: experience });
  }
}

async function startOnboardingComeback(
  data: TrainingSetupData,
  focus: TrackingFocus
): Promise<void> {
  const breakLength = data.comingBack?.breakLength;
  const today = localDayStartMs(new Date());
  await SettingsService.updateComebackState((current) =>
    current.status === 'active'
      ? current
      : {
          ...startedState(current, {
            track: focus,
            answers: {
              breakLength,
              location: data.location,
              daysPerWeek: data.daysPerWeek,
            },
            today,
          }),
          baseBefore: null,
        }
  );
}

export async function ensureGymForLocation(location: TrainingLocation): Promise<boolean> {
  if ((await GymService.getGyms()).length > 0) {
    return false;
  }

  const units = await SettingsService.get(SETTINGS.units);
  await GymService.createGym(
    {
      name: i18n.t(`onboarding.trainingSetup.gymNames.${location}`),
      barWeightKg: location === 'minimal' ? 0 : defaultBarWeightKg(units),
      plates: location === 'minimal' ? [] : defaultPlates(units),
      weightIncrementKg: defaultWeightIncrementKg(units),
      equipment: equipmentForLocation(location),
      weightUnit: null,
    },
    { makeActive: true }
  );

  return true;
}
