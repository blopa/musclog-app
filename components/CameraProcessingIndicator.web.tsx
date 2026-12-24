import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { Path, Svg } from 'react-native-svg';

import type { CameraSelection } from '@/constants/camera';
import { useTheme } from '@/hooks/useTheme';

export const CameraProcessingIndicator = ({
  cameraMode = null,
}: {
  cameraMode?: CameraSelection | null;
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  const getProcessingText = useCallback(() => {
    // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
    switch (cameraMode) {
      case 'ai-label-scan':
        return t('camera.processing.aiAnalyzingFood');
      case 'ai-meal-photo':
        return t('camera.processing.aiAnalyzingMeal');
      case 'auto':
        return t('camera.processing.checkingPhoto');
      default:
        return t('camera.processing.analyzingImage');
    }
  }, [cameraMode, t]);

  const getSubText = useCallback(() => {
    const isAiMode = cameraMode === 'ai-label-scan' || cameraMode === 'ai-meal-photo';
    return isAiMode
      ? t('camera.processing.processingNutrients')
      : t('camera.processing.processingData');
  }, [cameraMode, t]);

  return (
    <View className="flex-1 items-center justify-center">
      <View className="relative h-24 w-24">
        <View
          className="absolute inset-0 rounded-full border-4"
          style={{ borderColor: theme.colors.overlay.alwaysWhite90 }}
        />

        <View
          className="absolute inset-0 animate-spin-slow rounded-full border-4 border-transparent"
          style={{
            borderTopColor: theme.colors.overlay.alwaysWhite70,
            borderRightColor: theme.colors.status.indigo,
            borderBottomColor: theme.colors.status.indigo,
            borderLeftColor: theme.colors.overlay.alwaysWhite70,
          }}
        />

        <View className="absolute inset-0 items-center justify-center">
          <View className="h-8 w-8 animate-pulse items-center justify-center">
            <Svg
              width={32}
              height={32}
              fill="none"
              stroke={theme.colors.overlay.alwaysWhite70}
              strokeWidth={1.8}
              viewBox="0 0 24 24"
            >
              <Path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 3l1.8 4.5L18 9l-4.2 1.5L12 15l-1.8-4.5L6 9l4.2-1.5L12 3z"
              />
            </Svg>
          </View>
        </View>
      </View>

      <View className="mt-6">
        <Text
          className="text-center text-xl font-semibold"
          style={{ color: theme.colors.text.alwaysWhite }}
        >
          {getProcessingText()}
        </Text>

        <Text
          className="mt-2 text-center text-xs"
          style={{ color: theme.colors.overlay.alwaysWhite70 }}
        >
          {getSubText()}
        </Text>
      </View>
    </View>
  );
};
