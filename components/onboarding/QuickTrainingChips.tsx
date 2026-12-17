import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips } from '@/components/onboarding/ChoiceChips';
import { QuestionLabel } from '@/components/onboarding/QuestionLabel';
import type { LiftingExperience } from '@/database/models/User';
import type { TrainingLocation } from '@/utils/onboardingTraining';

const QUICK_LOCATION_OPTIONS: { value: TrainingLocation; labelKey: string }[] = [
  { value: 'gym', labelKey: 'onboarding.trainingSetup.location.gym' },
  { value: 'home', labelKey: 'onboarding.trainingSetup.location.home' },
  { value: 'minimal', labelKey: 'onboarding.trainingSetup.location.minimal' },
];

const QUICK_EXPERIENCE_OPTIONS: { value: LiftingExperience; labelKey: string }[] = [
  { value: 'beginner', labelKey: 'onboarding.trainingSetup.experience.beginner' },
  { value: 'intermediate', labelKey: 'onboarding.trainingSetup.experience.intermediate' },
  { value: 'advanced', labelKey: 'onboarding.trainingSetup.experience.advanced' },
];

type QuickTrainingChipsProps = {
  location: TrainingLocation;
  experience: LiftingExperience;
  onChangeLocation: (location: TrainingLocation) => void;
  onChangeExperience: (experience: LiftingExperience) => void;
};

export function QuickTrainingChips({
  location,
  experience,
  onChangeLocation,
  onChangeExperience,
}: QuickTrainingChipsProps) {
  const { t } = useTranslation();

  return (
    <View className="mb-6 gap-4">
      <View className="gap-2">
        <QuestionLabel>{t('onboarding.trainingSetup.locationLabel')}</QuestionLabel>
        <ChoiceChips
          options={QUICK_LOCATION_OPTIONS.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
          }))}
          value={location}
          onChange={onChangeLocation}
          testIDPrefix="first-workout-location"
        />
      </View>
      <View className="gap-2">
        <QuestionLabel>{t('onboarding.trainingSetup.experienceLabel')}</QuestionLabel>
        <ChoiceChips
          options={QUICK_EXPERIENCE_OPTIONS.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
          }))}
          value={experience}
          onChange={onChangeExperience}
          testIDPrefix="first-workout-experience"
        />
      </View>
    </View>
  );
}
