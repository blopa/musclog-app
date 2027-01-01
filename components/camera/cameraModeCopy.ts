import { FileText, type LucideIcon, ScanBarcode, ScanLine, Sparkles } from 'lucide-react-native';

import type { CameraSelection } from '@/constants/camera';

type CameraModeCopy = {
  Icon: LucideIcon;
  labelKey: string;
  descriptionKey: string;
  titleKey: string;
  subtitleKey: string;
  HintIcon: LucideIcon;
  hintKey: string;
};

const CAMERA_MODE_COPY: Record<CameraSelection, CameraModeCopy> = {
  auto: {
    Icon: ScanLine,
    labelKey: 'food.aiCamera.modes.auto',
    descriptionKey: 'food.aiCamera.modeDescriptions.auto',
    titleKey: 'food.aiCamera.autoTitle',
    subtitleKey: 'food.aiCamera.autoInstruction',
    HintIcon: ScanLine,
    hintKey: 'food.aiCamera.autoHint',
  },
  'barcode-scan': {
    Icon: ScanBarcode,
    labelKey: 'food.aiCamera.modes.barcodeScan',
    descriptionKey: 'food.aiCamera.modeDescriptions.barcode',
    titleKey: 'food.aiCamera.barcodeTitle',
    subtitleKey: 'food.aiCamera.barcodeAutoInstruction',
    HintIcon: ScanBarcode,
    hintKey: 'food.aiCamera.barcodeHint',
  },
  'ai-label-scan': {
    Icon: FileText,
    labelKey: 'food.aiCamera.modes.labelScan',
    descriptionKey: 'food.aiCamera.modeDescriptions.label',
    titleKey: 'food.aiCamera.labelTitle',
    subtitleKey: 'food.aiCamera.labelInstruction',
    HintIcon: Sparkles,
    hintKey: 'food.aiCamera.labelHint',
  },
  'ai-meal-photo': {
    Icon: Sparkles,
    labelKey: 'food.aiCamera.modes.mealPhoto',
    descriptionKey: 'food.aiCamera.modeDescriptions.meal',
    titleKey: 'food.aiCamera.mealTitle',
    subtitleKey: 'food.aiCamera.mealInstruction',
    HintIcon: Sparkles,
    hintKey: 'food.aiCamera.mealHint',
  },
};

const WITHOUT_AI: Partial<Record<CameraSelection, Partial<CameraModeCopy>>> = {
  'ai-label-scan': {
    labelKey: 'food.aiCamera.modes.liveLabelScan',
    descriptionKey: 'food.aiCamera.modeDescriptions.liveLabel',
  },
};

const WITHOUT_MEALS: Partial<Record<CameraSelection, Partial<CameraModeCopy>>> = {
  auto: { subtitleKey: 'food.aiCamera.autoInstructionNoMeal' },
};

export function cameraModeCopy(
  mode: CameraSelection,
  { isAiEnabled = true, readsMeals = true }: { isAiEnabled?: boolean; readsMeals?: boolean } = {}
): CameraModeCopy {
  return {
    ...CAMERA_MODE_COPY[mode],
    ...(isAiEnabled ? {} : WITHOUT_AI[mode]),
    ...(readsMeals ? {} : WITHOUT_MEALS[mode]),
  };
}
