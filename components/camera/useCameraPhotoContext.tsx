import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { cameraModeTraits } from '@/components/camera/cameraModeTraits';
import { LabelEnergyUnitButton } from '@/components/camera/LabelEnergyUnitButton';
import type { useLabelScanSession } from '@/components/camera/useLabelScanSession';
import type { useMealCameraSession } from '@/components/camera/useMealCameraSession';
import { AILabelContextModal } from '@/components/modals/AILabelContextModal';
import { AINutritionTrackingContextModal } from '@/components/modals/AINutritionTrackingContextModal';

type UseCameraPhotoContextOptions = {
  notes: ReturnType<typeof cameraModeTraits>['notes'];
  label: ReturnType<typeof useLabelScanSession>;
  meal: ReturnType<typeof useMealCameraSession>;
  onClose: () => void;
};

type CameraPhotoContext = {
  title: string;
  isSet: boolean;
  accessory: ReactNode;
  renderSheet: () => ReactNode;
};

export function useCameraPhotoContext({
  notes,
  label,
  meal,
  onClose,
}: UseCameraPhotoContextOptions): CameraPhotoContext {
  const { t } = useTranslation();

  if (notes === 'label') {
    return {
      title: t('food.aiLabelContext.title'),
      isSet: Boolean(label.note),
      accessory: <LabelEnergyUnitButton {...label.energy} />,
      renderSheet: () => (
        <AILabelContextModal
          visible={true}
          onClose={onClose}
          onApply={label.setNote}
          initialNote={label.note}
          labelEnergy={label.energy}
        />
      ),
    };
  }

  return {
    title: t('food.aiNutritionContext.title'),
    isSet: Boolean(meal.note),
    accessory: null,
    renderSheet: () => (
      <AINutritionTrackingContextModal
        visible={true}
        onClose={onClose}
        onApply={meal.applyNote}
        value={meal.typedNote}
        onChange={meal.setTypedNote}
      />
    ),
  };
}
