import {
  Dumbbell,
  Equal,
  Flame,
  Heart,
  type LucideIcon,
  Scale,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react-native';

import type { FitnessGoal, WeightGoal } from '@/database/models/User';

export type FitnessOption = {
  value: FitnessGoal;
  labelKey: string;
  icon: LucideIcon;
};

export type WeightOption = {
  value: WeightGoal;
  labelKey: string;
  icon: LucideIcon;
};

export const FITNESS_OPTIONS: FitnessOption[] = [
  { value: 'hypertrophy', labelKey: 'onboarding.quickGoals.buildMuscle', icon: Dumbbell },
  { value: 'strength', labelKey: 'onboarding.quickGoals.strength', icon: Zap },
  { value: 'endurance', labelKey: 'onboarding.quickGoals.endurance', icon: Flame },
  { value: 'weight_loss', labelKey: 'onboarding.quickGoals.weightLoss', icon: Scale },
  { value: 'general', labelKey: 'onboarding.quickGoals.general', icon: Heart },
];

export const WEIGHT_OPTIONS: WeightOption[] = [
  { value: 'lose', labelKey: 'onboarding.quickGoals.lose', icon: TrendingDown },
  { value: 'maintain', labelKey: 'onboarding.quickGoals.maintain', icon: Equal },
  { value: 'gain', labelKey: 'onboarding.quickGoals.gain', icon: TrendingUp },
];
