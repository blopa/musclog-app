import { PhotoChoiceSheet } from '@/components/camera/PhotoChoiceSheet';
import type { usePhotoRouting } from '@/components/camera/usePhotoRouting';
import type { PhotoRoutingAbilities } from '@/utils/photoRouting';

type PhotoRoutingSheetProps = PhotoRoutingAbilities & {
  routing: ReturnType<typeof usePhotoRouting>;
  onTypeBarcode: () => void;
  onSearchFood: () => void;
  onCreateFood: () => void;
  onOpenAiSettings: () => void;
};

export function PhotoRoutingSheet({
  routing,
  canReadLabel,
  canReadMeal,
  onTypeBarcode,
  onSearchFood,
  onCreateFood,
  onOpenAiSettings,
}: PhotoRoutingSheetProps) {
  if (!routing.choice) {
    return null;
  }

  const leaveFor = (next: () => void) => () => {
    routing.leave();
    next();
  };

  return (
    <PhotoChoiceSheet
      visible={true}
      reason={routing.choice.reason}
      canReadLabel={canReadLabel}
      canReadMeal={canReadMeal}
      onReadLabel={routing.chooseLabel}
      onReadMeal={routing.chooseMeal}
      onTypeBarcode={leaveFor(onTypeBarcode)}
      onSearchFood={leaveFor(onSearchFood)}
      onCreateFood={leaveFor(onCreateFood)}
      onRetake={routing.leave}
      onOpenAiSettings={leaveFor(onOpenAiSettings)}
      onClose={routing.closeChoice}
    />
  );
}
