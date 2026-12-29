import { X } from 'lucide-react-native';
import { SurfaceColorProvider } from 'platework/src/context/SurfaceColorContext';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { MemphisBackground } from 'platework/src/skin/MemphisBackground';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import React, { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ViewInstance } from 'react-native';
import {
  Keyboard,
  Platform,
  Text,
  TextInput as RNTextInput,
  TouchableWithoutFeedback, // it's deprecated, but using Pressable instead causes a gap below the modal on mobile
  View,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { shouldDismissBottomSheet } from '@/components/bottomSheetSwipe';
import { computeKeyboardSheetLift } from '@/components/keyboardSheetLift';
import { ModalScrollBody } from '@/components/modals/ModalScrollBody';
import { sheetSurfaceColor } from '@/components/sheetSurfaceColor';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { useWebModalLayerStyle } from '@/utils/webPhoneFrame';

import { Modal } from './theme/Modal';

const SHEET_SPRING = { damping: 34, mass: 1, stiffness: 321 };

function SheetGestureRoot({ children }: { children: ReactNode }) {
  // Android RN Modal content lives in its own window, outside the app's gesture root.
  return Platform.OS === 'android' ? (
    <GestureHandlerRootView style={{ flex: 1 }}>{children}</GestureHandlerRootView>
  ) : (
    children
  );
}

type BottomPopUpProps = {
  visible: boolean;
  onClose?: () => void;
  title: string;
  subtitle?: string;
  children?: ReactNode;
  nestedModals?: ReactNode;
  footer?: ReactNode;
  maxHeight?: number | 'auto' | `${number}%`;
  headerIcon?: ReactNode;
  scrollable?: boolean;
  modalOrigin?: string;
};

export function BottomPopUp({
  visible,
  onClose,
  title,
  subtitle,
  children,
  nestedModals,
  footer,
  maxHeight,
  headerIcon,
  scrollable = true,
  modalOrigin,
}: BottomPopUpProps) {
  // On Android, flex:1 children require a definite parent height — maxHeight alone is not enough.
  // When scrollable=false (custom sticky-header + inner ScrollView layout), set an explicit height
  // so the content view can actually expand.
  const effectiveMaxHeight = maxHeight ?? '90%';
  const sheetHeightStyle =
    !scrollable && Platform.OS !== 'web' ? { height: effectiveMaxHeight } : undefined;

  const { t } = useTranslation();
  const theme = useTheme();
  const { skin } = theme;
  const plated = isPlated(skin);
  const displayFont = useDisplayFont();
  const isCramped = useIsCramped();
  const insets = useAppSafeAreaInsets();
  const sheetSurfaceColorValue = sheetSurfaceColor(theme);
  /**
   * Android: `Modal` + edge-to-edge often reports `insets.bottom === 0` while the sheet is still laid out
   * to the physical screen bottom behind the system nav bar. Padding inside ScrollView does not move the
   * sheet — use bottom margin on the sheet so the whole panel sits above the nav bar.
   *
   * Use max(insets, 3xl): when insets are wrong in a Modal, 48dp still clears the typical 3-button bar.
   */
  const androidSheetBottomMargin =
    Platform.OS === 'android' ? Math.max(insets.bottom, theme.spacing.padding['3xl']) : 0;

  const contentBottomPadding =
    Platform.OS === 'android'
      ? theme.spacing.padding.xl
      : Math.max(insets.bottom, theme.spacing.padding.xl);

  const renderContent = () => {
    if (!children) {
      return null;
    }

    if (scrollable) {
      return (
        <ModalScrollBody
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.padding.xl,
            paddingTop: theme.spacing.padding.xl,
            paddingBottom: footer ? theme.spacing.padding.lg : contentBottomPadding,
          }}
          scrollEnabled={true}
          nestedScrollEnabled={true}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ModalScrollBody>
      );
    }

    return (
      <View
        style={{
          flex: 1,
          paddingHorizontal: theme.spacing.padding.xl,
          paddingTop: theme.spacing.padding.xl,
          paddingBottom: contentBottomPadding,
        }}
      >
        {children}
      </View>
    );
  };

  const hiddenOffset = theme.size['300'];
  const translateY = useSharedValue<number>(hiddenOffset);
  const dragY = useSharedValue(0);
  const canDismiss = onClose != null;
  const closeFromDrag = useCallback(() => {
    if (visible) {
      onClose?.();
    }
  }, [onClose, visible]);
  const dismissGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(canDismiss && visible)
        .maxPointers(1)
        .activeOffsetY(8)
        .failOffsetY(-12)
        .failOffsetX([-18, 18])
        .onUpdate(({ translationY }) => {
          dragY.set(Math.max(translationY, 0));
        })
        .onEnd(({ translationY, velocityY }, success) => {
          if (!success) {
            return;
          }

          if (shouldDismissBottomSheet(translationY, velocityY)) {
            // Let the existing close callback control visibility. Recover if it keeps the sheet open.
            dragY.set(withDelay(180, withSpring(0, SHEET_SPRING)));
            scheduleOnRN(closeFromDrag);
          } else {
            dragY.set(withSpring(0, SHEET_SPRING));
          }
        })
        .onFinalize((_event, success) => {
          if (!success) {
            dragY.set(withSpring(0, SHEET_SPRING));
          }
        }),
    [canDismiss, closeFromDrag, dragY, visible]
  );
  useEffect(() => {
    if (visible) {
      dragY.set(0);
    } else {
      cancelAnimation(dragY);
    }
  }, [canDismiss, dragY, visible]);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() + dragY.get() }],
  }));
  const sheetRef = useRef<ViewInstance>(null);
  const [rawKeyboardBottomLift, setKeyboardBottomLift] = useState(0);
  const keyboardBottomLift = visible ? rawKeyboardBottomLift : 0;

  const minSheetTop = Math.max(insets.top, theme.spacing.padding.md);
  const inputGap = theme.spacing.padding.base;

  useEffect(() => {
    if (Platform.OS === 'web' || !visible) {
      return;
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: { endCoordinates: { screenY: number; height: number } }) => {
      // Android: screenY and measureInWindow share screen coordinates; the window height does not.
      const keyboardTop = e.endCoordinates.screenY;
      const sheetBottom = keyboardTop + e.endCoordinates.height - androidSheetBottomMargin;
      const sheet = sheetRef.current;

      if (!sheet) {
        setKeyboardBottomLift(Math.max(0, sheetBottom - keyboardTop));
        return;
      }

      const applyLift = (sheetHeight: number, inputBottomInSheet: null | number) => {
        const sheetTop = sheetBottom - sheetHeight;
        setKeyboardBottomLift(
          computeKeyboardSheetLift({
            focusedInputBottom: inputBottomInSheet === null ? null : sheetTop + inputBottomInSheet,
            inputGap,
            keyboardTop,
            minSheetTop,
            sheetHeight,
            sheetTop,
          })
        );
      };

      const focusedInput = RNTextInput.State.currentlyFocusedInput();

      sheet.measureInWindow((_x, sheetY, _w, sheetHeight) => {
        if (!focusedInput) {
          applyLift(sheetHeight, null);
          return;
        }

        // measureInWindow is available on the native host ref at runtime;
        // RN's declared instance type doesn't expose it directly.
        (focusedInput as any).measureInWindow((_ix: number, y: number, _iw: number, h: number) => {
          applyLift(sheetHeight, y - sheetY + h);
        });
      });
    };

    const onHide = () => setKeyboardBottomLift(0);

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible, androidSheetBottomMargin, minSheetTop, inputGap]);

  useEffect(() => {
    translateY.set(
      visible ? withSpring(0, SHEET_SPRING) : withTiming(hiddenOffset, { duration: 250 })
    );
  }, [visible, translateY, hiddenOffset]);

  const webBackdropStyle = useWebModalLayerStyle({ variant: 'fullscreen' });

  const sheetContent = () => (
    <>
      <View className="border-b border-border-dark">
        {canDismiss ? (
          <GestureDetector gesture={dismissGesture} touchAction="none">
            <View
              testID="bottom-sheet-drag-handle"
              aria-hidden
              collapsable={false}
              style={{ alignItems: 'center', height: 24, justifyContent: 'center' }}
            >
              <View
                testID="bottom-sheet-grip"
                pointerEvents="none"
                style={{
                  width: theme.size['10'],
                  height: plated ? skin.outline.strong * 2 : 4,
                  backgroundColor: plated ? skin.tones.primary.fill : theme.colors.text.tertiary,
                  borderColor: plated ? skin.tones.primary.ink : undefined,
                  borderWidth: plated ? skin.outline.regular : 0,
                  borderRadius: theme.borderRadius.full,
                }}
              />
            </View>
          </GestureDetector>
        ) : null}
        <View
          className={`flex-row items-center justify-between gap-3 px-6 pb-4 ${canDismiss ? 'pt-1' : 'pt-4'}`}
        >
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            {headerIcon && !isCramped ? <View className="shrink-0">{headerIcon}</View> : null}
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
                {title}
              </Text>
              {subtitle ? (
                <Text className="mt-0.5 text-sm text-text-secondary">{subtitle}</Text>
              ) : null}
            </View>
          </View>
          {onClose ? (
            <SkinPressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={4}
              className="h-9 w-9 shrink-0 items-center justify-center rounded-control bg-bg-tint active:opacity-70"
              onPress={() => onClose?.()}
            >
              <X size={theme.iconSize.md} color={theme.colors.text.secondary} />
            </SkinPressable>
          ) : null}
        </View>
      </View>

      {renderContent()}

      {footer ? (
        <View
          className="border-t border-border-dark px-6 pt-2"
          style={{
            paddingBottom: contentBottomPadding,
          }}
        >
          {footer}
        </View>
      ) : null}
    </>
  );

  return (
    <SurfaceColorProvider color={sheetSurfaceColorValue}>
      <Modal
        modalOrigin={modalOrigin}
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => onClose?.()}
        statusBarTranslucent={Platform.OS !== 'web'}
      >
        <SheetGestureRoot>
          <View
            className="flex-1"
            style={[{ backgroundColor: 'transparent' }, webBackdropStyle]}
            pointerEvents="box-none"
          >
            <TouchableWithoutFeedback onPress={() => onClose?.()}>
              <View
                style={[
                  { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
                  { backgroundColor: theme.colors.overlay.scrim60 },
                ]}
              />
            </TouchableWithoutFeedback>
            <View
              className="flex-1 justify-end"
              style={
                Platform.OS === 'web'
                  ? { display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }
                  : undefined
              }
              pointerEvents="box-none"
            >
              <Animated.View
                ref={sheetRef}
                style={[
                  {
                    borderTopWidth: plated ? 0 : theme.borderWidth.thin,
                    borderColor: theme.colors.border.dark,
                    backgroundColor: sheetSurfaceColorValue,
                    overflow: 'hidden',
                    borderTopLeftRadius: theme.borderRadius['3xl'],
                    borderTopRightRadius: theme.borderRadius['3xl'],
                    maxHeight: effectiveMaxHeight,
                    width: '100%',
                    marginBottom: androidSheetBottomMargin + keyboardBottomLift,
                  },
                  sheetHeightStyle,
                  slideStyle,
                ]}
              >
                {plated ? (
                  <SkinSurface
                    testID="sheet-surface"
                    tone="dark"
                    plate="none"
                    outline="strong"
                    radius={theme.borderRadius['3xl']}
                    constrainContent
                    style={{ flexShrink: 1, flexGrow: scrollable ? undefined : 1 }}
                    faceStyle={{
                      borderBottomWidth: 0,
                      borderBottomLeftRadius: 0,
                      borderBottomRightRadius: 0,
                    }}
                  >
                    <MemphisBackground surface="sheet" />
                    {sheetContent()}
                  </SkinSurface>
                ) : (
                  sheetContent()
                )}
              </Animated.View>
            </View>
          </View>
        </SheetGestureRoot>
        {nestedModals}
      </Modal>
    </SurfaceColorProvider>
  );
}
