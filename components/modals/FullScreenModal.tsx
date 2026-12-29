import { BackButton } from 'platework/src/components/BackButton';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { MemphisBackground } from 'platework/src/skin/MemphisBackground';
import { ReactNode, RefObject, useRef, useState } from 'react';
import {
  Platform,
  type ScrollViewInstance,
  type ScrollViewProps,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import {
  KeyboardAwareScrollView,
  KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomButtonWrapper } from '@/components/BottomButtonWrapper';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import {
  BOTTOM_BUTTON_TOP_FADE,
  footerClearance,
  SCROLL_CUE_MAX_HEIGHT,
  scrollCueBottom,
} from '@/components/modals/footerClearance';
import { SwipeToReturnWrapper } from '@/components/SwipeToReturnWrapper';
import { Modal } from '@/components/theme/Modal';
import { ScrollCueFadeIn, type ScrollCueVariant, useScrollFade } from '@/hooks/useScrollFade';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';

const HEADER_TITLE_BASIS = 140;

export type FullScreenScroller = Pick<
  ScrollViewProps,
  | 'onLayout'
  | 'onScroll'
  | 'onContentSizeChange'
  | 'scrollEventThrottle'
  | 'style'
  | 'showsVerticalScrollIndicator'
> & {
  ref: RefObject<any>;
  className: string;
  contentContainerStyle: ViewStyle;
};

type FullScreenModalProps = {
  visible: boolean;
  onClose: () => void;
  onShow?: () => void;
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  fixedContent?: ReactNode;
  scrollViewKey?: string;
  footer?: ReactNode;
  children?: ReactNode;
  modals?: ReactNode;
  scrollable?: boolean;
  renderScroller?: (scroller: FullScreenScroller) => ReactNode;
  showHeader?: boolean;
  showBackgroundPattern?: boolean;
  closable?: boolean;
  scrollViewRef?: RefObject<KeyboardAwareScrollViewRef | null>;
  showConfetti?: boolean;
  confettiWithLoggy?: boolean;
  scrollCue?: ScrollCueVariant | 'none';
  overlay?: ReactNode;
  keyboardShouldPersistTaps?: 'handled';
  modalOrigin?: string;
};

export function FullScreenModal({
  visible,
  onClose,
  onShow,
  title,
  subtitle,
  headerRight,
  fixedContent,
  scrollViewKey,
  children,
  scrollable = true,
  renderScroller,
  footer,
  showHeader = true,
  showBackgroundPattern = true,
  closable = true,
  scrollViewRef,
  showConfetti = false,
  confettiWithLoggy = true,
  scrollCue = 'subtle',
  overlay,
  modals,
  keyboardShouldPersistTaps,
  modalOrigin,
}: FullScreenModalProps) {
  const theme = useTheme();
  const { skin } = theme;
  const plated = isPlated(skin);
  const displayFont = useDisplayFont();
  const rule = plated
    ? { borderColor: skin.tones.dark.outline, borderWidth: skin.outline.strong }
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

  // A fresh Modal per open avoids a ghost native window that captures touches:
  // https://github.com/facebook/react-native/issues/29455
  const [modalInstance] = useKeyedState<number>(
    (previous) => (previous && visible ? previous.value + 1 : (previous?.value ?? 0)),
    [visible]
  );

  const webScrollViewStyle =
    Platform.OS === 'web'
      ? ({
          touchAction: 'pan-y',
        } as any)
      : {};

  const scrollerProps = {
    ...(showsScrollCue ? scrollHandlers : {}),
    className: 'flex-1',
    showsVerticalScrollIndicator: false,
    style: webScrollViewStyle,
    contentContainerStyle: {
      paddingBottom: footer
        ? footerClearance(footerHeight, theme.spacing.padding['4xl'], theme.spacing.padding.sm)
        : theme.spacing.padding.lg,
    },
  };

  const renderBody = () => {
    if (!scrollable) {
      return (
        <View className="flex-1" pointerEvents="auto">
          {children}
        </View>
      );
    }

    if (renderScroller) {
      return (
        <>
          {renderScroller({ ...scrollerProps, ref: bodyRef })}
          {children}
        </>
      );
    }

    return (
      <KeyboardAwareScrollView
        key={scrollViewKey}
        ref={bodyRef}
        {...scrollerProps}
        bottomOffset={16}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      >
        {children}
      </KeyboardAwareScrollView>
    );
  };

  return (
    <Modal
      modalOrigin={modalOrigin}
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
                {closable ? <BackButton onPress={onClose} /> : null}
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: HEADER_TITLE_BASIS }}>
                  <Text
                    className="text-lg font-semibold text-text-primary"
                    {...(plated ? { style: displayFont } : {})}
                  >
                    {title}
                  </Text>
                  {plated && title ? (
                    <View
                      pointerEvents="none"
                      style={{
                        backgroundColor: skin.tones.yellow.fill,
                        width: 32,
                        height: skin.outline.strong,
                        marginTop: 4,
                      }}
                    />
                  ) : null}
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
            {showBackgroundPattern ? <MemphisBackground surface="modal" /> : null}
            {fixedContent}
            {renderBody()}
            {modals}

            {showsScrollCue && FadeIndicator && footer ? (
              <ScrollCueFadeIn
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
              <BottomButtonWrapper
                onHeightChange={setFooterHeight}
                topAccessory={showsScrollCue ? FadeIndicator : null}
                topAccessoryOverlap={BOTTOM_BUTTON_TOP_FADE}
                topAccessoryHeight={showsScrollCue ? SCROLL_CUE_MAX_HEIGHT : 0}
              >
                {rule ? (
                  <View
                    style={{
                      borderTopWidth: rule.borderWidth,
                      borderColor: rule.borderColor,
                      paddingTop: theme.spacing.padding.base,
                    }}
                  >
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

            {showsScrollCue && !footer ? (
              <View
                pointerEvents="box-none"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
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
