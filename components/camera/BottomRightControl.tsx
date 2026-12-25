import { MessageSquareText } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { BottomSlot } from '@/components/camera/cameraModeTraits';
import { MealDraftButton } from '@/components/camera/MealDraftButton';
import {
  SmartCameraRoundButton,
  SmartCameraTextSearchButton,
} from '@/components/SmartCameraActions';
import { useTheme } from '@/hooks/useTheme';

type BottomRightControlProps = {
  slot: BottomSlot;
  onTextSearchPress: () => void;
  draftPhotos: readonly string[];
  onDraftPress: () => void;
  photoContext: {
    title: string;
    isSet: boolean;
    accessory: ReactNode;
    onPress: () => void;
  };
  isContextButtonHidden: boolean;
};

export function BottomRightControl({
  slot,
  onTextSearchPress,
  draftPhotos,
  onDraftPress,
  photoContext,
  isContextButtonHidden,
}: BottomRightControlProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  switch (slot.kind) {
    case 'textSearch':
      return <SmartCameraTextSearchButton onPress={onTextSearchPress} />;
    case 'mealDraft':
      return (
        <MealDraftButton
          uri={draftPhotos[0]}
          count={draftPhotos.length}
          accessibilityLabel={t('food.mealPhotos.reviewPhotos', { count: draftPhotos.length })}
          onPress={onDraftPress}
        />
      );
    case 'empty':
      return <View className="h-12 w-12" />;
    case 'photoContext':
      return (
        <View className="flex-row items-center gap-2">
          {photoContext.accessory}
          <SmartCameraRoundButton
            accessibilityLabel={photoContext.title}
            selected={photoContext.isSet}
            size="md"
            onPress={photoContext.onPress}
            opacity={isContextButtonHidden ? 0 : 1}
            tone="orange"
            tilt={3}
          >
            {(ink) => <MessageSquareText size={theme.iconSize.lg} color={ink} />}
          </SmartCameraRoundButton>
          {slot.withTextSearch ? <SmartCameraTextSearchButton onPress={onTextSearchPress} /> : null}
        </View>
      );
  }
}
