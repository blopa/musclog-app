import { MessageSquareText } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { MealDraftButton } from '@/components/camera/MealDraftButton';
import {
  SmartCameraRoundButton,
  SmartCameraTextSearchButton,
} from '@/components/SmartCameraActions';
import { useTheme } from '@/hooks/useTheme';

type BottomRightControlProps = {
  onTextSearchPress?: () => void;
  mealDraft: { photos: readonly string[]; onPress: () => void } | null;
  photoContext: {
    title: string;
    isSet: boolean;
    accessory: ReactNode;
    onPress: () => void;
  } | null;
  isContextButtonHidden: boolean;
};

export function BottomRightControl({
  onTextSearchPress,
  mealDraft,
  photoContext,
  isContextButtonHidden,
}: BottomRightControlProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const textSearch = onTextSearchPress ? (
    <SmartCameraTextSearchButton onPress={onTextSearchPress} />
  ) : null;

  if (textSearch && !photoContext) {
    return textSearch;
  }

  if (mealDraft && mealDraft.photos.length > 0) {
    return (
      <MealDraftButton
        uri={mealDraft.photos[0]}
        count={mealDraft.photos.length}
        accessibilityLabel={t('food.mealPhotos.reviewPhotos', { count: mealDraft.photos.length })}
        onPress={mealDraft.onPress}
      />
    );
  }

  if (mealDraft || !photoContext) {
    return <View className="h-12 w-12" />;
  }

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
      {textSearch}
    </View>
  );
}
