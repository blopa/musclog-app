import { ArrowLeft } from 'lucide-react-native';
import { ReactNode, RefObject, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, type ScrollViewInstance, Text, View } from 'react-native';
import {
  KeyboardAwareScrollView,
  KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomButtonWrapper } from '@/components/BottomButtonWrapper';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { footerClearance, scrollCueBottom } from '@/components/modals/footerClearance';
import { SwipeToReturnWrapper } from '@/components/SwipeToReturnWrapper';
import { Modal } from '@/components/theme/Modal';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { type ScrollCueVariant, useScrollFade } from '@/hooks/useScrollFade';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';

const HEADER_TITLE_BASIS = 140;

type FullScreenModalProps = {
  visible: boolean;
  onClose: () => void;
  onShow?: () => void;
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  scrollable?: boolean;
  showHeader?: boolean;
  closable?: boolean;
  scrollViewRef?: RefObject<KeyboardAwareScrollViewRef | null>;
  showConfetti?: boolean;
  confettiWithLoggy?: boolean;
  scrollCue?: ScrollCueVariant | 'none';
  overlay?: ReactNode;
};

function ModalContent({
  visible,
  onClose,
  onShow,
  title,
  subtitle,
  headerRight,
  children,
  scrollable = true,
  footer,
  showHeader = true,
  closable = true,
  scrollViewRef,
  showConfetti = false,
  confettiWithLoggy = true,
  scrollCue = 'subtle',
  overlay,
  plated = false,
}: FullScreenModalProps & { plated?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const rule =
    plated && theme.skin.tones
      ? { borderColor: theme.skin.tones.dark.outline, borderWidth: theme.skin.outline.strong }
      : undefined;
  const ownScrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const bodyRef = scrollViewRef ?? ownScrollRef;
  const { scrollProps, FadeIndicator } = useScrollFade(
    bodyRef as unknown as RefObject<ScrollViewInstance | null>,
    scrollCue === 'full' ? 'full' : 'subtle'
  );
  const showsScrollCue = scrollable && scrollCue !== 'none';
  const { ref: _cueRef, ...scrollHandlers } = scrollProps;
  const webModalStyle = useWebModalLayerStyle({ variant: 'fullscreen' });
  const [footerHeight, setFooterHeight] = useState(0);

  // Force remount of Modal when visibility changes to prevent "ghost" native window
  // that captures touches. See: https://github.com/facebook/react-native/issues/29455
  const [modalInstance, setModalInstance] = useState(0);
  const wasVisibleRef = useRef(visible);

  useLayoutEffect(() => {
    if (visible && !wasVisibleRef.current) {
      setModalInstance((current) => current + 1);
    }

    wasVisibleRef.current = visible;
  }, [visible]);

  // Web-specific ScrollView styles to prevent browser gestures
  const webScrollViewStyle =
    Platform.OS === 'web'
      ? ({
          // Allow vertical scrolling but prevent horizontal browser gestures
          touchAction: 'pan-y',
        } as any)
      : {};

  return (
    <Modal
      key={Platform.OS !== 'web' ? `modal-${modalInstance}` : undefined}
      visible={visible}
      transparent={false}
      animationType="slide"
      onRequestClose={closable ? onClose : undefined}
      onShow={onShow}
      statusBarTranslucent={Platform.OS !== 'web'}
    >
      <SafeAreaView
        edges={Platform.OS !== 'web' ? ['top', 'bottom'] : []}
        className="flex-1 bg-bg-primary"
        style={webModalStyle}
      >
        <SwipeToReturnWrapper
          onClose={onClose}
          enabled={closable}
          className="flex-1"
          pointerEvents="auto"
        >
          {showHeader ? (
            <View
              className="border-b border-border-light bg-bg-primary"
              style={
                rule
                  ? { borderBottomWidth: rule.borderWidth, borderColor: rule.borderColor }
                  : undefined
              }
            >
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: theme.spacing.gap.sm,
                  minHeight: theme.size['14'],
                  paddingLeft: closable ? theme.spacing.padding.sm : theme.spacing.padding.base,
                  paddingRight: theme.spacing.padding.base,
                  paddingVertical: theme.spacing.padding.sm,
                }}
              >
                {closable ? (
                  <Pressable
                    accessibilityLabel={t('common.back')}
                    accessibilityRole="button"
                    style={{
                      padding: theme.spacing.padding.md,
                      borderRadius: theme.borderRadius.full,
                    }}
                    onPress={onClose}
                    hitSlop={4}
                  >
                    <ArrowLeft size={theme.iconSize.md} color={theme.colors.text.primary} />
                  </Pressable>
                ) : null}
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: HEADER_TITLE_BASIS }}>
                  <Text
                    className="text-lg font-semibold text-text-primary"
                    {...(plated ? { style: displayFont } : {})}
                  >
                    {title}
                  </Text>
                  {subtitle ? (
                    <Text className="mt-0.5 text-sm font-normal text-text-secondary">
                      {subtitle}
                    </Text>
                  ) : null}
                </View>
                {headerRight ? <View style={{ marginLeft: 'auto' }}>{headerRight}</View> : null}
              </View>
            </View>
          ) : null}

          <View className="flex-1" pointerEvents="box-none">
            {scrollable ? (
              <KeyboardAwareScrollView
                ref={bodyRef}
                {...(showsScrollCue ? scrollHandlers : {})}
                className="flex-1"
                showsVerticalScrollIndicator={false}
                style={webScrollViewStyle}
                contentContainerStyle={{
                  paddingBottom: footer
                    ? footerClearance(
                        footerHeight,
                        theme.spacing.padding['4xl'],
                        theme.spacing.padding.sm
                      )
                    : theme.spacing.padding.lg,
                }}
                bottomOffset={16}
              >
                {children}
              </KeyboardAwareScrollView>
            ) : (
              <View className="flex-1" pointerEvents="auto">
                {children}
              </View>
            )}

            {showsScrollCue && FadeIndicator && footer ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: scrollCueBottom(footerHeight),
                  backgroundColor: theme.colors.background.primary,
                }}
              />
            ) : null}

            {footer ? (
              <BottomButtonWrapper onHeightChange={setFooterHeight}>
                {plated && rule ? (
                  <View style={{ borderTopWidth: rule.borderWidth, borderColor: rule.borderColor }}>
                    {footer}
                    <View style={{ height: theme.spacing.margin.base }} />
                  </View>
                ) : (
                  <>
                    {footer}
                    <View style={{ height: theme.spacing.margin.base }} />
                  </>
                )}
              </BottomButtonWrapper>
            ) : null}

            {showsScrollCue ? (
              <View
                pointerEvents="box-none"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: scrollCueBottom(footerHeight),
                }}
              >
                {FadeIndicator}
              </View>
            ) : null}

            {overlay ? (
              <View
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'rgba(0, 0, 0, 0.6)',
                  padding: theme.spacing.padding.base,
                }}
              >
                {overlay}
              </View>
            ) : null}
          </View>
        </SwipeToReturnWrapper>
      </SafeAreaView>
      {showConfetti ? <ConfettiOverlay withLoggy={confettiWithLoggy} /> : null}
    </Modal>
  );
}

export function FullScreenModal(props: FullScreenModalProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? <ModalContent {...props} plated /> : <ModalContent {...props} />;
}
