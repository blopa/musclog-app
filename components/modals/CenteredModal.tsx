import { X } from 'lucide-react-native';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { sheetSurfaceColor } from '@/components/sheetSurfaceColor';
import { SkinSurface } from '@/components/skin/SkinSurface';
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
};

function CenteredModalContent({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth,
  isLoading = false,
  scrollable = false,
  plated,
}: CenteredModalProps & { plated: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const webBackdropStyle = useWebModalLayerStyle({ variant: 'layer' });
  const body = <View className="p-5">{children}</View>;

  const dialogContent = (
    <>
      <View
        style={{
          borderBottomWidth: theme.borderWidth.thin,
          borderBottomColor: theme.colors.border.dark,
        }}
      >
        <View className="flex-row items-center justify-between py-3 pl-5 pr-2">
          <View className="flex-1">
            <Text className="text-lg font-semibold text-text-primary">{title}</Text>
            {subtitle ? (
              <Text className="mt-0.5 text-sm text-text-secondary">{subtitle}</Text>
            ) : null}
          </View>
          <Pressable
            accessibilityLabel={t('common.close')}
            accessibilityRole="button"
            className="h-11 w-11 items-center justify-center"
            onPress={isLoading ? undefined : onClose}
            disabled={isLoading}
          >
            <X size={theme.iconSize.sm} color={theme.colors.text.secondary} />
          </Pressable>
        </View>
      </View>

      {scrollable ? <ScrollView style={{ flexShrink: 1 }}>{body}</ScrollView> : body}

      {footer ? (
        <View className="border-t border-border-dark bg-bg-tint/50 px-5 py-3">{footer}</View>
      ) : null}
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
      <View
        className="flex-1"
        style={[{ backgroundColor: theme.colors.overlay.scrim60 }, webBackdropStyle]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={isLoading ? undefined : onClose} />
        <View className="flex-1 items-center justify-center p-4" pointerEvents="box-none">
          {plated ? (
            <SkinSurface
              tone="dark"
              tier="slab"
              plate="lg"
              outline="strong"
              cutScale={0.75}
              decor={[{ shape: 'sparks', tone: 'primary', anchor: 'topRight' }]}
              style={{
                width: '100%',
                maxWidth: maxWidth || theme.size['384'],
                maxHeight: scrollable ? windowHeight - 32 : undefined,
              }}
              faceStyle={{
                padding: (theme.skin.cut.chamfer + theme.skin.cut.jitter) * 0.75,
                maxHeight: scrollable ? windowHeight - 32 - theme.skin.plateOffset.lg : undefined,
              }}
              testID="centered-skin-surface"
            >
              {dialogContent}
            </SkinSurface>
          ) : (
            <View
              className="w-full overflow-hidden rounded-card border border-border-dark"
              style={{
                backgroundColor: sheetSurfaceColor(theme),
                maxWidth: maxWidth || theme.size['384'],
                maxHeight: scrollable ? windowHeight - 32 : undefined,
              }}
            >
              {dialogContent}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

export function CenteredModal(props: CenteredModalProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? (
    <CenteredModalContent {...props} plated />
  ) : (
    <CenteredModalContent {...props} plated={false} />
  );
}
