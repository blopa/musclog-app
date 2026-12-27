import { PhotoChoiceSheet } from '@/components/camera/PhotoChoiceSheet';
import type { PhotoChoice, usePhotoRouting } from '@/components/camera/usePhotoRouting';
import type { PhotoRoutingAbilities } from '@/utils/photoRouting';

type PhotoRoutingSheetProps = PhotoRoutingAbilities & {
  routing: ReturnType<typeof usePhotoRouting>;
  choice: PhotoChoice;
  onTypeBarcode: () => void;
  onSearchFood: () => void;
  onCreateFood: () => void;
  onOpenAiSettings: () => void;
};

export function PhotoRoutingSheet({
  routing,
  choice,
  canReadLabel,
  canReadMeal,
  onTypeBarcode,
  onSearchFood,
  onCreateFood,
  onOpenAiSettings,
}: PhotoRoutingSheetProps) {
  const leaveFor = (next: () => void) => () => {
    routing.leave();
    next();
  };

  return (
    <PhotoChoiceSheet
      visible={true}
      reason={choice.reason}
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
