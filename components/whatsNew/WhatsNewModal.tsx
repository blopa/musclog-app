import { X } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { IconButton } from 'platework/src/components/IconButton';
import { PageIndicators } from 'platework/src/components/PageIndicators';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useScrollFade } from 'platework/src/hooks/useScrollFade';
import { isPlated } from 'platework/src/theme/skin';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Platform, ScrollView, Text, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';

import { CloudSettingsModal } from '@/components/modals/CloudSettingsModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { LogCardioModal } from '@/components/modals/LogCardioModal';
import { PremiumModal } from '@/components/modals/PremiumModal';
import { SupporterModal } from '@/components/modals/SupporterModal';
import { TextReaderSettingsModal } from '@/components/modals/TextReaderSettingsModal';
import { WorkoutImportModal } from '@/components/modals/WorkoutImportModal';
import { WorkoutSettingsModal } from '@/components/modals/WorkoutSettingsModal';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { useThemePreview } from '@/hooks/useThemePreview';
import { useWhatsNewChoiceValues } from '@/hooks/useWhatsNewChoiceValues';
import { syncAppIconWithTheme } from '@/services/themeAppIcon';
import { inBackground } from '@/utils/inBackground';
import {
  WHATS_NEW_ACTION_CATALOG,
  type WhatsNewAction,
  type WhatsNewModalAction,
  type WhatsNewRoute,
} from '@/utils/whatsNew/catalog';
import { isSinglePageTour, type WhatsNewFlow } from '@/utils/whatsNew/flow';
import { pageAfterSwipe } from '@/utils/whatsNew/pageSwipe';

import { WhatsNewBlockView } from './WhatsNewBlockView';
import { whatsNewIcons } from './whatsNewIcons';
import { WhatsNewIntro } from './WhatsNewIntro';

type Props = {
  visible: boolean;
  flow: WhatsNewFlow;
  onDismiss: () => void | Promise<void>;
  onNavigate: (route: WhatsNewRoute) => void;
};

function unhandledModalAction(action: never): never {
  throw new Error(`Missing What's new modal: ${action}`);
}

function renderActionModal(
  action: WhatsNewModalAction | null,
  visible: boolean,
  onClose: () => void
) {
  switch (action) {
    case null:
      return null;
    case 'openWorkoutSettings':
      return <WorkoutSettingsModal visible={visible} onClose={onClose} />;
    case 'openCardioLog':
      return <LogCardioModal visible={visible} onClose={onClose} />;
    case 'openWorkoutImport':
      return <WorkoutImportModal visible={visible} onClose={onClose} />;
    case 'openPremium':
      return <PremiumModal visible={visible} onClose={onClose} />;
    case 'openSupporter':
      return <SupporterModal visible={visible} onClose={onClose} />;
    case 'openCloud':
      return <CloudSettingsModal visible={visible} onClose={onClose} />;
    case 'openLabelReader':
      return <TextReaderSettingsModal visible={visible} onClose={onClose} />;
    default:
      return unhandledModalAction(action);
  }
}

export function WhatsNewModal({ visible, flow, onDismiss, onNavigate }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const themePreview = useThemePreview();
  const [openingPreference] = useKeyedState(() => themePreview.preference, [visible]);
  const [openingPlated] = useKeyedState(() => isPlated(theme.skin), [visible]);
  const { formatInteger } = useFormatAppNumber();
  const [pageIndex, setPageIndex] = useSubModalState(visible, 0);
  const [activeAction, setActiveAction] = useSubModalState<WhatsNewModalAction | null>(
    visible,
    null
  );
  const [openedPinned, setOpenedPinned] = useSubModalState(visible, false);
  const [closing, setClosing] = useState(false);
  const [closeFailed, setCloseFailed] = useSubModalState(visible, false);
  const closingRef = useRef(false);
  const { scrollProps, FadeIndicator, scrollRef } = useScrollFade();
  const choices = useWhatsNewChoiceValues(visible && activeAction === null);
  const busy = closing || themePreview.saving || Object.values(choices.saving).some(Boolean);
  const singlePage = isSinglePageTour(flow);
  const total = singlePage ? 1 : flow.pages.length + 1;
  const pageLabel = t('whatsNew.pageOf', {
    current: formatInteger(pageIndex + 1),
    total: formatInteger(total),
  });

  useEffect(() => {
    if (!visible) {
      return;
    }

    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (total > 1) {
      AccessibilityInfo.announceForAccessibility(pageLabel);
    }
  }, [visible, pageIndex, pageLabel, total, scrollRef]);

  const dismiss = async (route?: WhatsNewRoute) => {
    if (closingRef.current || busy || activeAction !== null) {
      return;
    }

    closingRef.current = true;
    setClosing(true);
    setCloseFailed(false);
    try {
      await onDismiss();
      if (themePreview.preference !== openingPreference || isPlated(theme.skin) !== openingPlated) {
        inBackground(syncAppIconWithTheme(themePreview.preference), 'whatsNew.syncAppIcon');
      }

      if (route) {
        onNavigate(route);
      }
    } catch {
      setCloseFailed(true);
    } finally {
      closingRef.current = false;
      setClosing(false);
    }
  };

  const action = (key: WhatsNewAction) => {
    const spec = WHATS_NEW_ACTION_CATALOG[key];
    if (spec.kind === 'route') {
      void dismiss(spec.route);
    } else {
      setActiveAction(key as WhatsNewModalAction);
    }
  };

  const swipe = Gesture.Pan()
    .enabled(total > 1 && !busy && activeAction === null)
    .maxPointers(1)
    .activeOffsetX([-18, 18])
    .failOffsetY([-12, 12])
    .runOnJS(true)
    .onEnd(({ translationX, translationY }) => {
      setPageIndex((index) => pageAfterSwipe(index, total, translationX, translationY));
    });

  const page = flow.pages[singlePage ? 0 : pageIndex - 1];
  const pinned = singlePage
    ? page.blocks.find((block) => block.type === 'action' && block.primary)
    : undefined;
  const pinnedAction = pinned?.type === 'action' ? pinned : null;
  const pageBlocks = page
    ? page.blocks
        .filter((block) => block !== pinned)
        .map((block) => (
          <WhatsNewBlockView
            key={`${page.key}:${block.id}`}
            block={block}
            choices={choices}
            onAction={action}
            themePreview={themePreview}
            disabled={busy}
          />
        ))
    : null;

  const singlePageFooter = (
    <View className="gap-3">
      {pinnedAction ? (
        <>
          {pinnedAction.descriptionKey ? (
            <Text className="text-center text-sm text-text-secondary">
              {t(pinnedAction.descriptionKey)}
            </Text>
          ) : null}
          <Button
            width="full"
            label={t(pinnedAction.labelKey)}
            icon={pinnedAction.icon ? whatsNewIcons[pinnedAction.icon] : undefined}
            disabled={busy}
            onPress={() => {
              setOpenedPinned(true);
              action(pinnedAction.action);
            }}
          />
        </>
      ) : null}
      <Button
        width="full"
        variant={pinnedAction ? 'outline' : 'accent'}
        label={t(pinnedAction && !openedPinned ? 'whatsNew.notNow' : 'whatsNew.done')}
        disabled={busy}
        loading={closing}
        onPress={() => void dismiss()}
      />
    </View>
  );

  const pagedFooter = (
    <>
      <View accessible accessibilityLabel={pageLabel}>
        <PageIndicators totalPages={total} currentPage={pageIndex} />
      </View>
      <View className="flex-row gap-3">
        <Button
          width="flex-1"
          variant="outline"
          label={t(pageIndex > 0 ? 'whatsNew.back' : 'whatsNew.skip')}
          disabled={busy}
          onPress={() => (pageIndex > 0 ? setPageIndex((index) => index - 1) : void dismiss())}
        />
        <Button
          width="flex-1"
          label={t(pageIndex === total - 1 ? 'whatsNew.done' : 'whatsNew.next')}
          disabled={busy}
          loading={closing}
          onPress={() =>
            pageIndex === total - 1 ? void dismiss() : setPageIndex((index) => index + 1)
          }
        />
      </View>
    </>
  );

  const pageArea = (
    <GestureDetector gesture={swipe} touchAction="pan-y">
      <View collapsable={false} className="flex-1" testID="whats-new-swipe">
        <ScrollView
          {...scrollProps}
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            padding: theme.spacing.padding.lg,
            gap: theme.spacing.gap.xl,
            paddingVertical: singlePage ? theme.spacing.padding.sm : theme.spacing.padding.lg,
            justifyContent: singlePage ? 'center' : undefined,
          }}
        >
          {!singlePage && pageIndex === 0 ? <WhatsNewIntro flow={flow} /> : pageBlocks}
        </ScrollView>
        {FadeIndicator}
      </View>
    </GestureDetector>
  );

  return (
    <FullScreenModal
      visible={visible}
      onClose={() => void dismiss()}
      title={t('whatsNew.title')}
      closable={activeAction === null}
      showHeader={false}
      scrollable={false}
    >
      <View className="flex-row items-center justify-between border-b border-border-light px-4 py-2">
        <Text accessibilityRole="header" className="text-lg font-semibold text-text-primary">
          {t('whatsNew.title')}
        </Text>
        <IconButton
          icon={X}
          accessibilityLabel={t('whatsNew.skip')}
          variant="ghost"
          disabled={busy}
          onPress={() => void dismiss()}
        />
      </View>
      {Platform.OS === 'android' ? (
        <GestureHandlerRootView style={{ flex: 1 }}>{pageArea}</GestureHandlerRootView>
      ) : (
        pageArea
      )}
      <View className="gap-4 border-t border-border-light bg-bg-primary px-4 py-4">
        {closeFailed ? (
          <Text accessibilityRole="alert" className="text-sm text-status-error">
            {t('whatsNew.dismissFailed')}
          </Text>
        ) : null}
        {singlePage ? singlePageFooter : pagedFooter}
      </View>
      {renderActionModal(activeAction, visible, () => setActiveAction(null))}
    </FullScreenModal>
  );
}
