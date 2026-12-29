import { X } from 'lucide-react-native';
import { SurfaceColorProvider } from 'platework/src/context/SurfaceColorContext';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { PlatedKey } from 'platework/src/skin/PlatedKey';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { DialogSurface } from '@/components/modals/DialogSurface';
import { ModalScrollBody } from '@/components/modals/ModalScrollBody';
import { sheetSurfaceColor } from '@/components/sheetSurfaceColor';
import { Modal } from '@/components/theme/Modal';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';
type CenteredModalProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: number;
  isLoading?: boolean;
  scrollable?: boolean;
  modalOrigin?: string;
};

export function CenteredModal({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth,
  isLoading = false,
  scrollable = false,
  modalOrigin,
}: CenteredModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const plated = isPlated(skin);
  const { height: windowHeight } = useWindowDimensions();
  const webBackdropStyle = useWebModalLayerStyle({ variant: 'layer' });
  const body = <View className="p-5">{children}</View>;

  const dialogContent = (
    <>
      <View
        style={{
          borderBottomWidth: plated ? skin.outline.regular : theme.borderWidth.thin,
          borderBottomColor: plated ? skin.tones.dark.outline : theme.colors.border.dark,
        }}
      >
        <View className="flex-row items-center justify-between py-3 pl-5 pr-2">
          <View className="flex-1">
            <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
              {title}
            </Text>
            {subtitle ? (
              <Text className="mt-0.5 text-sm text-text-secondary">{subtitle}</Text>
            ) : null}
          </View>
          {plated ? (
            <PlatedKey
              face={44 - skin.plateOffset.sm}
              tone="yellow"
              radius={theme.borderRadius.tag}
              accessibilityLabel={t('common.close')}
              onPress={onClose}
              busy={isLoading}
              style={isLoading ? { opacity: theme.colors.opacity.medium } : undefined}
            >
              {(ink) => <X size={theme.iconSize.sm} color={ink} />}
            </PlatedKey>
          ) : (
            <Pressable
              accessibilityLabel={t('common.close')}
              accessibilityRole="button"
              className="h-11 w-11 items-center justify-center"
              onPress={isLoading ? undefined : onClose}
              disabled={isLoading}
            >
              <X size={theme.iconSize.sm} color={theme.colors.text.secondary} />
            </Pressable>
          )}
        </View>
      </View>

      {scrollable ? (
        <SurfaceColorProvider color={sheetSurfaceColor(theme)}>
          <ModalScrollBody style={{ flexShrink: 1 }}>{body}</ModalScrollBody>
        </SurfaceColorProvider>
      ) : (
        body
      )}

      {footer ? (
        <View className="border-t border-border-dark bg-bg-tint px-5 py-3">{footer}</View>
      ) : null}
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
      <View
        className="flex-1"
        style={[{ backgroundColor: theme.colors.overlay.scrim60 }, webBackdropStyle]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={isLoading ? undefined : onClose} />
        <View className="flex-1 items-center justify-center p-4" pointerEvents="box-none">
          <DialogSurface
            maxWidth={maxWidth || theme.size['384']}
            maxHeight={scrollable ? windowHeight - 32 : undefined}
            flatClassName="rounded-card"
            flatStyle={{ backgroundColor: sheetSurfaceColor(theme) }}
            decor={[{ shape: 'sparks', tone: 'primary', anchor: 'topRight' }]}
            testID="centered-skin-surface"
          >
            {dialogContent}
          </DialogSurface>
        </View>
      </View>
    </Modal>
  );
}
