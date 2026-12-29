import { Button } from 'platework/src/components/Button';
import { SurfaceColorProvider } from 'platework/src/context/SurfaceColorContext';
import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import { type ReactNode, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { DialogSurface } from '@/components/modals/DialogSurface';
import { Modal } from '@/components/theme/Modal';
import { useScrollFade } from '@/hooks/useScrollFade';
import { useTheme } from '@/hooks/useTheme';
import { warningHaptic } from '@/utils/feedbackHaptics';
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
  children?: ReactNode;
  closeOnConfirm?: boolean;
  keyboardInset?: number;
  modalOrigin?: string;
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

export function ConfirmationModal({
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
  children,
  closeOnConfirm = true,
  keyboardInset = 0,
  modalOrigin,
}: ConfirmationModalProps) {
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

    if (variant === 'destructive') {
      warningHaptic();
    }

    await Promise.resolve(onConfirm());
    if (closeOnConfirm) {
      onClose();
    }
  }, [closeOnConfirm, isLoading, onClose, onConfirm, variant]);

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
              className="gap-6"
              style={{
                paddingHorizontal: theme.spacing.padding['2xl'],
                paddingBottom: theme.spacing.padding['2xl'],
              }}
            >
              {children}
              {buttons}
            </View>
          </>
        ) : (
          <View className="gap-6" style={{ padding: theme.spacing.padding['2xl'] }}>
            {messageBlock}
            {children}
            {buttons}
          </View>
        )}
      </SurfaceColorProvider>
    </>
  );

  return (
    <Modal
      modalOrigin={modalOrigin}
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={isLoading ? () => {} : onClose}
      statusBarTranslucent={Platform.OS !== 'web'}
    >
      <Pressable
        className="flex-1 items-center justify-center p-4"
        style={[
          { backgroundColor: backdropColor },
          webBackdropStyle,
          keyboardInset > 0 ? { paddingBottom: keyboardInset + 16 } : null,
        ]}
        onPress={isLoading ? undefined : onClose}
      >
        <DialogSurface
          maxWidth={modalMaxWidth}
          maxHeight={scrollable ? windowHeight - keyboardInset - 32 : undefined}
          flatStyle={{
            backgroundColor: theme.colors.background.card,
            borderColor: theme.colors.border.accent,
            borderRadius: theme.borderRadius.xl,
          }}
          swallowsPress
          decor={[{ shape: 'sparks', tone: 'primary', anchor: 'topRight' }]}
          testID="confirmation-skin-surface"
        >
          {dialogContent}
        </DialogSurface>
      </Pressable>
    </Modal>
  );
}
