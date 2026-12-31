import { CircleCheck, Info, Sparkles } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import type { LabelCapture, LabelPhoto } from '@/components/camera/useLiveLabelReader';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import { useTheme } from '@/hooks/useTheme';

const STRIP_ASPECT = 0.6;
const PREVIEW_FRAME_CENTER = 0.38;

function LabelPhotoStrip({ photo }: { photo: LabelPhoto }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const height = width * STRIP_ASPECT;
  const fullHeight =
    photo.isPreview && photo.width && photo.height ? (width * photo.height) / photo.width : 0;
  const isTaller = fullHeight > height;

  return (
    <View
      className="w-full overflow-hidden rounded-card"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        height: height || undefined,
        borderColor: theme.colors.border.light,
        borderWidth: theme.borderWidth.thin,
        backgroundColor: theme.colors.background.tint,
      }}
    >
      <Image
        source={{ uri: photo.uri }}
        resizeMode={isTaller ? 'cover' : 'contain'}
        style={{
          position: 'absolute',
          width: '100%',
          height: isTaller ? fullHeight : '100%',
          top: isTaller
            ? -Math.min(
                fullHeight - height,
                Math.max(0, fullHeight * PREVIEW_FRAME_CENTER - height / 2)
              )
            : 0,
        }}
      />
    </View>
  );
}

export function LabelCapturePanel({
  capture: { photo, checked, isPerServing },
}: {
  capture: LabelCapture;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isProven = checked && !isPerServing;
  const Icon = isProven ? CircleCheck : Info;
  const readKey = checked
    ? 'food.aiCamera.liveLabel.noteChecked'
    : 'food.aiCamera.liveLabel.noteUnchecked';
  const noteKey = isPerServing ? 'food.aiCamera.liveLabel.notePerServing' : readKey;

  return (
    <View className="px-4 pt-3">
      {photo ? (
        <ZoomableThumbnail uri={photo.uri}>
          <LabelPhotoStrip photo={photo} />
        </ZoomableThumbnail>
      ) : null}
      <View className="flex-row items-center gap-2 py-2">
        <Icon
          size={theme.iconSize.sm}
          color={isProven ? theme.colors.status.success : theme.colors.status.warning}
        />
        <Text className="min-w-0 flex-1 text-xs text-text-secondary">{t(noteKey)}</Text>
      </View>
    </View>
  );
}

export function FillWithAiButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();

  return (
    <Button
      label={t('food.aiCamera.liveLabel.fillWithAi')}
      icon={Sparkles}
      variant="secondary"
      width="full"
      onPress={onPress}
      testID="label-fill-with-ai"
    />
  );
}
