import { useScrollFade } from 'platework/src/hooks/useScrollFade';
import { type ReactNode, type RefObject, useState } from 'react';
import { ScrollView, type ScrollViewInstance, View } from 'react-native';
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomButtonWrapper } from '@/components/BottomButtonWrapper';
import {
  BOTTOM_BUTTON_TOP_FADE,
  footerClearance,
  SCROLL_CUE_MAX_HEIGHT,
} from '@/components/modals/footerClearance';
import { ScreenLayout } from '@/components/ScreenLayout';

const GAP_ABOVE_FOOTER = 24;
const PADDING_WITHOUT_FOOTER = 48;

type OnboardingScrollScaffoldProps = {
  header?: ReactNode;
  footer?: ReactNode;
  overlays?: ReactNode;
  keyboardAware?: boolean;
  keyboardShouldPersistTaps?: 'handled';
  safeArea?: boolean;
  scrollRef?: RefObject<ScrollViewInstance | null>;
  children: ReactNode;
};

export function OnboardingScrollScaffold({
  header,
  footer,
  overlays,
  keyboardAware = false,
  keyboardShouldPersistTaps,
  safeArea = true,
  scrollRef,
  children,
}: OnboardingScrollScaffoldProps) {
  const { scrollProps, FadeIndicator } = useScrollFade(scrollRef);
  const { ref: scrollerRef, ...scrollHandlers } = scrollProps;
  const [footerHeight, setFooterHeight] = useState(0);
  const contentContainerStyle = {
    paddingBottom: footer
      ? footerClearance(footerHeight, GAP_ABOVE_FOOTER, GAP_ABOVE_FOOTER)
      : PADDING_WITHOUT_FOOTER,
  };

  const screen = (
    <>
      {header}

      {keyboardAware ? (
        <KeyboardAwareScrollView
          {...scrollHandlers}
          ref={scrollerRef as unknown as RefObject<KeyboardAwareScrollViewRef | null>}
          bottomOffset={16}
          className="flex-1"
          contentContainerStyle={contentContainerStyle}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <ScrollView
          {...scrollProps}
          className="flex-1"
          contentContainerStyle={contentContainerStyle}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      )}

      {footer ? (
        <BottomButtonWrapper
          onHeightChange={setFooterHeight}
          topAccessory={FadeIndicator}
          topAccessoryOverlap={BOTTOM_BUTTON_TOP_FADE}
          topAccessoryHeight={SCROLL_CUE_MAX_HEIGHT}
        >
          {footer}
        </BottomButtonWrapper>
      ) : (
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        >
          {FadeIndicator}
        </View>
      )}

      {overlays}
    </>
  );

  return (
    <ScreenLayout>
      {safeArea ? (
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
          {screen}
        </SafeAreaView>
      ) : (
        screen
      )}
    </ScreenLayout>
  );
}
