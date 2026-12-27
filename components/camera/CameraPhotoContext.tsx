import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';

import type { cameraModeTraits } from '@/components/camera/cameraModeTraits';
import { LabelEnergyUnitButton } from '@/components/camera/LabelEnergyUnitButton';
import type { useLabelScanSession } from '@/components/camera/useLabelScanSession';
import type { useMealCameraSession } from '@/components/camera/useMealCameraSession';
import { AILabelContextModal } from '@/components/modals/AILabelContextModal';
import { AINutritionTrackingContextModal } from '@/components/modals/AINutritionTrackingContextModal';

type CameraPhotoContextProps = {
  notes: ReturnType<typeof cameraModeTraits>['notes'];
  label: ReturnType<typeof useLabelScanSession>;
  meal: ReturnType<typeof useMealCameraSession>;
};

export function cameraPhotoContextMeta(
  { notes, label, meal }: CameraPhotoContextProps,
  t: TFunction
): {
  title: string;
  isSet: boolean;
  accessory: ReactNode;
} {
  if (notes === 'label') {
    return {
      title: t('food.aiLabelContext.title'),
      isSet: Boolean(label.note),
      accessory: <LabelEnergyUnitButton {...label.energy} />,
    };
  }

  return {
    title: t('food.aiNutritionContext.title'),
    isSet: Boolean(meal.note),
    accessory: null,
  };
}

export function CameraPhotoContextSheet({
  notes,
  label,
  meal,
  onClose,
}: CameraPhotoContextProps & { onClose: () => void }) {
  if (notes === 'label') {
    return (
      <AILabelContextModal
        visible={true}
        onClose={onClose}
        onApply={label.setNote}
        initialNote={label.note}
        labelEnergy={label.energy}
      />
    );
  }

  return (
    <AINutritionTrackingContextModal
      visible={true}
      onClose={onClose}
      onApply={meal.applyNote}
      value={meal.typedNote}
      onChange={meal.setTypedNote}
    />
  );
}
