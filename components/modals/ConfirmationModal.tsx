import { type ReactNode, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { Button } from '@/components/theme/Button';
import { Modal } from '@/components/theme/Modal';
import { SurfaceColorProvider } from '@/context/SurfaceColorContext';
import { useScrollFade } from '@/hooks/useScrollFade';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';

export type ConfirmationModalVariant = 'destructive' | 'primary' | 'default';

type ConfirmationModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: ConfirmationModalVariant;
  maxWidth?: number;
  isLoading?: boolean;
  warning?: string | null;
  scrollable?: boolean;
};

function ScrollableMessage({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const { scrollProps, FadeIndicator } = useScrollFade();

  return (
    <View style={{ flexShrink: 1 }}>
      <ScrollView style={{ flexShrink: 1 }} testID="confirmation-modal-scroll" {...scrollProps}>
        <View
          className="gap-6"
          style={{
            padding: theme.spacing.padding['2xl'],
            paddingBottom: theme.spacing.padding.lg,
          }}
        >
          {children}
        </View>
      </ScrollView>
      {FadeIndicator}
    </View>
  );
}

function ConfirmationModalContent({
  visible,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = 'default',
  maxWidth,
  isLoading = false,
  warning,
  scrollable = false,
  plated,
}: ConfirmationModalProps & { plated: boolean }) {
  const theme = useTheme();
  const warningInk = useSkinInk('warning');
  const { height: windowHeight } = useWindowDimensions();
  const { t } = useTranslation();
  const defaultCancelLabel = cancelLabel || t('common.cancel');
  const modalMaxWidth = maxWidth || theme.size['400'];

  const handleConfirm = useCallback(async () => {
    if (isLoading) {
      return;
    }

    await Promise.resolve(onConfirm());
    onClose();
  }, [isLoading, onClose, onConfirm]);

  const getConfirmButtonVariant = (): 'accent' | 'discard' => {
    return variant === 'destructive' ? 'discard' : 'accent';
  };

  const backdropColor = theme.colors.overlay.backdrop;

  const webBackdropStyle = useWebModalLayerStyle({ variant: 'centered' });

  const messageBlock = (
    <>
      <Text
        className="leading-relaxed"
        style={{
          fontSize: theme.typography.fontSize.sm,
          color: theme.colors.text.secondary,
        }}
      >
        {message}
      </Text>

      {warning ? (
        <SkinBox
          tone="warning"
          nested
          className="rounded-control border-l-4 p-3"
          style={{
            backgroundColor: `${theme.colors.status.warning}10`,
            borderColor: theme.colors.status.warning,
            borderLeftWidth: 4,
          }}
        >
          <Text
            className="text-sm font-medium leading-relaxed"
            style={{
              color: warningInk ?? theme.colors.status.warning,
            }}
          >
            {warning}
          </Text>
        </SkinBox>
      ) : null}
    </>
  );

  const buttons = (
    <View className="flex-row flex-wrap" style={{ gap: theme.spacing.gap.md }}>
      <Button
        label={defaultCancelLabel}
        variant="outline"
        size="sm"
        width="flex-1"
        onPress={onClose}
        disabled={isLoading}
      />
      <Button
        label={confirmLabel}
        variant={getConfirmButtonVariant()}
        size="sm"
        width="flex-1"
        onPress={handleConfirm}
        disabled={isLoading}
        loading={isLoading}
      />
    </View>
  );

  const dialogContent = (
    <>
      <SurfaceColorProvider color={theme.colors.background.card}>
        <View
          style={{
            borderBottomWidth: theme.borderWidth.thin,
            borderBottomColor: theme.colors.border.dark,
          }}
        >
          <View
            style={{
              padding: theme.spacing.padding['2xl'],
              paddingBottom: theme.spacing.padding.lg,
            }}
          >
            <Text
              className="font-bold text-text-primary"
              style={{ fontSize: theme.typography.fontSize.lg }}
            >
              {title}
            </Text>
          </View>
        </View>

        {scrollable ? (
          <>
            <ScrollableMessage>{messageBlock}</ScrollableMessage>
            <View
              style={{
                paddingHorizontal: theme.spacing.padding['2xl'],
                paddingBottom: theme.spacing.padding['2xl'],
              }}
            >
              {buttons}
            </View>
          </>
        ) : (
          <View className="gap-6" style={{ padding: theme.spacing.padding['2xl'] }}>
            {messageBlock}
            {buttons}
          </View>
        )}
      </SurfaceColorProvider>
    </>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={isLoading ? () => {} : onClose}
      statusBarTranslucent={Platform.OS !== 'web'}
    >
      <Pressable
        className="flex-1 items-center justify-center p-4"
        style={[{ backgroundColor: backdropColor }, webBackdropStyle]}
        onPress={isLoading ? undefined : onClose}
      >
        {plated ? (
          <Pressable
            className="w-full"
            style={{
              maxWidth: modalMaxWidth,
              maxHeight: scrollable ? windowHeight - 32 : undefined,
            }}
            onPress={(e) => e.stopPropagation()}
          >
            <SkinSurface
              tone="dark"
              tier="slab"
              plate="lg"
              outline="strong"
              cutScale={0.75}
              decor={[{ shape: 'sparks', tone: 'primary', anchor: 'topRight' }]}
              style={{ maxHeight: scrollable ? windowHeight - 32 : undefined }}
              faceStyle={{
                padding: (theme.skin.cut.chamfer + theme.skin.cut.jitter) * 0.75,
                maxHeight: scrollable ? windowHeight - 32 - theme.skin.plateOffset.lg : undefined,
              }}
              testID="confirmation-skin-surface"
            >
              {dialogContent}
            </SkinSurface>
          </Pressable>
        ) : (
          <Pressable
            className="w-full overflow-hidden border border-border-dark"
            style={{
              backgroundColor: theme.colors.background.card,
              maxWidth: modalMaxWidth,
              maxHeight: scrollable ? windowHeight - 32 : undefined,
              borderColor: theme.colors.border.accent,
              borderRadius: theme.borderRadius.xl,
            }}
            onPress={(e) => e.stopPropagation()}
          >
            {dialogContent}
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

export function ConfirmationModal(props: ConfirmationModalProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? (
    <ConfirmationModalContent {...props} plated />
  ) : (
    <ConfirmationModalContent {...props} plated={false} />
  );
}
