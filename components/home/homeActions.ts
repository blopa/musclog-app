import {
  BookOpen,
  Camera,
  Dumbbell,
  Footprints,
  LucideIcon,
  NotebookPen,
  ScanLine,
  UtensilsCrossed,
} from 'lucide-react-native';

import { ActionButtonTone } from '@/components/ActionButton';
import { DEFAULT_HOME_ACTIONS, HomeActionKey, MIN_HOME_ACTIONS } from '@/constants/homeActions';

export type HomeActionContext = {
  isAiConfigured: boolean;
  isAiMealPhotoEnabled: boolean;
  isWeb: boolean;
  hasCamera: boolean;
};

export type HomeActionConfig = {
  labelKey: string;
  icon: LucideIcon;
  tone: ActionButtonTone;
  isAvailable: (context: HomeActionContext) => boolean;
};

const ALWAYS = () => true;

export const HOME_ACTIONS: Record<HomeActionKey, HomeActionConfig> = {
  start_workout: {
    labelKey: 'home.actions.startWorkout',
    icon: Dumbbell,
    tone: 'accent',
    isAvailable: ALWAYS,
  },
  track_food: {
    labelKey: 'home.actions.trackFood',
    icon: UtensilsCrossed,
    tone: 'muted',
    isAvailable: ALWAYS,
  },
  scan_barcode: {
    labelKey: 'home.actions.scanBarcode',
    icon: ScanLine,
    tone: 'muted',
    isAvailable: ({ isWeb, hasCamera }) => !isWeb && hasCamera,
  },
  ai_photo: {
    labelKey: 'home.actions.aiPhoto',
    icon: Camera,
    tone: 'accent',
    isAvailable: ({ isAiConfigured, isAiMealPhotoEnabled, isWeb, hasCamera }) =>
      isAiConfigured && isAiMealPhotoEnabled && !isWeb && hasCamera,
  },
  my_meals: {
    labelKey: 'home.actions.myMeals',
    icon: BookOpen,
    tone: 'muted',
    isAvailable: ALWAYS,
  },
  add_note: {
    labelKey: 'home.actions.addNote',
    icon: NotebookPen,
    tone: 'muted',
    isAvailable: ALWAYS,
  },
  log_cardio: {
    labelKey: 'home.actions.logCardio',
    icon: Footprints,
    tone: 'muted',
    isAvailable: ALWAYS,
  },
};

export function homeActionListLabel(label: string): string {
  return label.replace(/\n/g, ' ');
}

export function reconcileHomeActions(
  selected: readonly HomeActionKey[],
  available: readonly HomeActionKey[]
): readonly HomeActionKey[] {
  const kept = selected.filter((key) => available.includes(key));
  if (kept.length >= MIN_HOME_ACTIONS) {
    return kept.length === selected.length ? selected : kept;
  }

  const topUp = [...new Set([...DEFAULT_HOME_ACTIONS, ...available])].filter(
    (key) => available.includes(key) && !kept.includes(key)
  );

  return [...kept, ...topUp].slice(0, MIN_HOME_ACTIONS);
}

export function orderHomeActionRows(
  selected: readonly HomeActionKey[],
  available: readonly HomeActionKey[]
): readonly HomeActionKey[] {
  return [
    ...selected.filter((key) => available.includes(key)),
    ...available.filter((key) => !selected.includes(key)),
  ];
}
