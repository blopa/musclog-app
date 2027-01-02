import { Flag, Save, Trash2, X } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { SkinBox, SkinPressable } from 'platework/src/skin/SkinBox';
import { Sticker } from 'platework/src/skin/Sticker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, Text, View } from 'react-native';

import { Modal } from '@/components/theme/Modal';
import { useTheme } from '@/hooks/useTheme';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';

type EndWorkoutModalProps = {
  visible: boolean;
  onClose: () => void;
  onFinishAndSave?: () => void | Promise<void>;
  onFinishAndDiscard?: () => void | Promise<void>;
  modalOrigin?: string;
};

export function EndWorkoutModal({
  visible,
  onClose,
  onFinishAndSave,
  onFinishAndDiscard,
  modalOrigin,
}: EndWorkoutModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const cramped = useIsCramped();
  const [isSaving, setIsSaving] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const isBusy = isSaving || isDiscarding;

  const webBackdropStyle = useWebModalLayerStyle({ variant: 'centered' });

  return (
    <Modal
      modalOrigin={modalOrigin}
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={isBusy ? () => {} : onClose}
      statusBarTranslucent={Platform.OS !== 'web'}
    >
      <Pressable
        accessible={false}
        focusable={false}
        className="flex-1 items-center justify-center p-4"
        style={[{ backgroundColor: theme.colors.overlay.scrim60 }, webBackdropStyle]}
        onPress={isBusy ? undefined : onClose}
      >
        <Pressable
          accessible={false}
          focusable={false}
          onPress={(e) => e.stopPropagation()}
          style={{ width: '100%', maxWidth: theme.size['384'] }}
        >
          <SkinBox
            style={{
              backgroundColor: theme.colors.background.cardElevated,
              borderRadius: theme.borderRadius['3xl'],
              borderWidth: theme.borderWidth.thin,
              borderColor: theme.colors.border.dark,
              overflow: 'hidden',
              width: '100%',
            }}
          >
            <View
              style={{
                borderBottomWidth: theme.borderWidth.thin,
                borderBottomColor: theme.colors.border.dark,
              }}
            >
              <View
                className={`flex-row items-center justify-between gap-3 ${cramped ? 'p-5' : 'p-6'}`}
              >
                <View className="min-w-0 flex-1 flex-row items-center gap-3">
                  {cramped ? null : (
                    <Sticker
                      size={48}
                      tilt={-4}
                      flatClassName="h-12 w-12 shrink-0 items-center justify-center rounded-full bg-bg-tint"
                      flatInk={theme.colors.accent.primary}
                    >
                      {(ink) => <Flag size={theme.iconSize.sm} color={ink} fill={ink} />}
                    </Sticker>
                  )}
                  <Text className="min-w-0 flex-1 text-lg font-semibold text-text-primary">
                    {t('endWorkout.title')}
                  </Text>
                </View>
                <SkinPressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.close')}
                  className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-bg-tint active:bg-bg-cardElevated"
                  onPress={isBusy ? undefined : onClose}
                  disabled={isBusy}
                >
                  <X size={theme.iconSize.md} color={theme.colors.text.secondary} />
                </SkinPressable>
              </View>
            </View>

            <View className="p-6">
              <Text className="text-base leading-relaxed text-text-primary">
                {t('endWorkout.confirmation')}
              </Text>
            </View>

            <View className="gap-3 px-4 pb-6">
              <Button
                label={t('endWorkout.finishAndSave')}
                icon={Save}
                size="sm"
                width="full"
                onPress={async () => {
                  if (isSaving) {
                    return;
                  }

                  setIsSaving(true);
                  await new Promise<void>((resolve) => setTimeout(resolve, 1));
                  try {
                    await (onFinishAndSave?.() ?? Promise.resolve());
                  } finally {
                    setIsSaving(false);
                  }
                }}
                loading={isSaving}
                disabled={isSaving || isDiscarding}
              />

              <Button
                label={t('endWorkout.finishAndDiscard')}
                icon={Trash2}
                variant="discard"
                size="sm"
                width="full"
                onPress={async () => {
                  if (isDiscarding) {
                    return;
                  }

                  setIsDiscarding(true);
                  await new Promise<void>((resolve) => setTimeout(resolve, 1));
                  try {
                    await (onFinishAndDiscard?.() ?? Promise.resolve());
                  } finally {
                    setIsDiscarding(false);
                  }
                }}
                loading={isDiscarding}
                disabled={isSaving || isDiscarding}
              />
            </View>
          </SkinBox>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
