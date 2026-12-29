import { ChevronLeft, ChevronRight, Monitor } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { IconButton } from 'platework/src/components/IconButton';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, Text, useColorScheme, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';

import { THEME_IDS, type ThemeOption } from '@/constants/settings';
import type { AppearanceSettings } from '@/database/services/appearanceSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  DEFAULT_THEME_BY_MODE,
  defaultBackgroundFor,
  defaultPlatedFor,
  THEME_DEFINITIONS,
} from '@/theme.registry';
import { resolveThemeId } from '@/utils/themeSelection';

import { FullScreenModal } from './FullScreenModal';
import { ThemePickerPreview } from './ThemePickerPreview';

const OPTIONS: readonly ThemeOption[] = ['system', ...THEME_IDS];
const MIN_SWIPE_DISTANCE = 40;

type ThemePickerModalProps = {
  initial: AppearanceSettings;
  onApply: (draft: AppearanceSettings) => Promise<void>;
  onClose: () => void;
};

// Mount a fresh picker for each visit. The draft stays outside persisted settings and the
// global theme provider until Apply, so cancelling never has to roll back the app.
export function ThemePickerModal({ initial, onApply, onClose }: ThemePickerModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const systemScheme = useColorScheme();
  const [draft, setDraft] = useState(initial);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [failed, setFailed] = useState(false);
  const applyingRef = useRef(false);
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);

  const index = OPTIONS.indexOf(draft.preference);
  // On native, a fixed app theme can override the scheme reported by React Native.
  const systemPreviews = Platform.OS !== 'web' && draft.preference === 'system';
  const previewIds = systemPreviews
    ? [DEFAULT_THEME_BY_MODE.light, DEFAULT_THEME_BY_MODE.dark]
    : [resolveThemeId(draft.preference, systemScheme)];
  const plated = draft.plated ?? defaultPlatedFor(previewIds[0]);
  const background = draft.background ?? defaultBackgroundFor(previewIds[0]);
  const label = t(`settings.theme.options.${draft.preference}.label`);
  const page = t('settings.theme.picker.position', { current: index + 1, total: OPTIONS.length });

  function select(preference: ThemeOption) {
    if (!applyingRef.current) {
      setDraft((current) => ({ ...current, preference }));
    }
  }

  function step(direction: -1 | 1) {
    if (!applying) {
      setDraft((current) => {
        const next = OPTIONS[OPTIONS.indexOf(current.preference) + direction];
        return next ? { ...current, preference: next } : current;
      });
    }
  }

  async function apply() {
    if (applyingRef.current) {
      return;
    }

    applyingRef.current = true;
    setApplying(true);
    setFailed(false);
    try {
      await onApply(draft);
    } catch {
      applyingRef.current = false;
      setApplying(false);
      setFailed(true);
      return;
    }

    onClose();
  }

  const gesture = Gesture.Pan()
    .enabled(!applying)
    .maxPointers(1)
    .activeOffsetX([-18, 18])
    .failOffsetY([-12, 12])
    .runOnJS(true)
    .onEnd(({ translationX, translationY }) => {
      if (
        Math.abs(translationX) >= MIN_SWIPE_DISTANCE &&
        Math.abs(translationX) > Math.abs(translationY)
      ) {
        step(translationX < 0 ? 1 : -1);
      }
    });

  const sample = (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <View collapsable={false} className="gap-3" testID="theme-picker-swipe">
        {previewIds.map((previewId) => (
          <View key={previewId}>
            {systemPreviews ? (
              <Text className="mb-2 text-sm font-semibold text-text-secondary">
                {t(`settings.theme.options.${previewId}.label`)}
              </Text>
            ) : null}
            <ThemePickerPreview
              themeId={previewId}
              isPlated={draft.plated ?? defaultPlatedFor(previewId)}
              hasBackground={draft.background ?? defaultBackgroundFor(previewId)}
            />
          </View>
        ))}
      </View>
    </GestureDetector>
  );

  return (
    <FullScreenModal
      visible
      title={t('settings.theme.picker.title')}
      subtitle={t('settings.theme.picker.subtitle')}
      onClose={() => {
        if (!applyingRef.current) {
          onClose();
        }
      }}
      showBackgroundPattern={false}
      scrollCue="full"
      scrollViewRef={scrollRef}
      footer={
        <View className="w-full self-center" style={{ maxWidth: 520 }}>
          {failed ? (
            <Text accessibilityRole="alert" className="mb-2 text-sm text-status-error">
              {t('settings.theme.picker.applyError')}
            </Text>
          ) : null}
          <Button
            label={t('settings.theme.picker.apply', { theme: label })}
            onPress={() => void apply()}
            loading={applying}
            width="full"
            testID="theme-picker-apply"
          />
        </View>
      }
    >
      <View className="w-full gap-3 self-center px-4 pt-4" style={{ maxWidth: 520 }}>
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text className="text-xs font-semibold text-text-secondary">
            {t('settings.theme.picker.demoLabel')}
          </Text>
          <Text className="text-xs text-text-secondary">{page}</Text>
        </View>
        {Platform.OS === 'android' ? (
          <GestureHandlerRootView style={{ width: '100%' }}>{sample}</GestureHandlerRootView>
        ) : (
          sample
        )}
        <View className="flex-row items-center gap-2">
          <IconButton
            icon={ChevronLeft}
            accessibilityLabel={t('settings.theme.picker.previous')}
            onPress={() => step(-1)}
            disabled={index === 0 || applying}
          />
          <View className="min-w-0 flex-1 items-center px-1" accessibilityLiveRegion="polite">
            <Text className="text-center text-lg font-bold text-text-primary">{label}</Text>
            <Text className="text-center text-xs text-text-secondary">
              {t(`settings.theme.options.${draft.preference}.description`)}
            </Text>
            <View
              className="mt-2 flex-row flex-wrap justify-center gap-1"
              accessible={false}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {OPTIONS.map((option, i) => (
                <View
                  key={option}
                  className="h-1 rounded-full"
                  style={{
                    width: i === index ? 14 : 4,
                    backgroundColor:
                      i === index ? theme.colors.accent.primary : theme.colors.text.tertiary,
                  }}
                />
              ))}
            </View>
          </View>
          <IconButton
            icon={ChevronRight}
            accessibilityLabel={t('settings.theme.picker.next')}
            onPress={() => step(1)}
            disabled={index === OPTIONS.length - 1 || applying}
          />
        </View>
        <ToggleInput
          items={[
            {
              key: 'preview_plated',
              label: t('settings.theme.plated.title'),
              value: plated,
              disabled: applying,
              onValueChange: (value) => setDraft((current) => ({ ...current, plated: value })),
            },
            {
              key: 'preview_background',
              label: t('settings.theme.background.title'),
              value: background,
              disabled: applying,
              onValueChange: (value) => setDraft((current) => ({ ...current, background: value })),
            },
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: galleryOpen, disabled: applying }}
          className="min-h-11 items-center justify-center self-center px-3 py-2"
          disabled={applying}
          onPress={() => setGalleryOpen((open) => !open)}
        >
          <Text className="text-center text-sm font-semibold text-accent-primary">
            {galleryOpen
              ? t('settings.theme.picker.hideGallery')
              : t('settings.theme.picker.browse')}
          </Text>
        </Pressable>
        {galleryOpen ? (
          <View className="flex-row flex-wrap gap-2">
            {OPTIONS.map((option) => {
              const selected = draft.preference === option;
              return (
                <SkinPressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: applying }}
                  disabled={applying}
                  onPress={() => {
                    select(option);
                    setGalleryOpen(false);
                    scrollRef.current?.scrollTo({ y: 0, animated: false });
                  }}
                  className="min-h-11 flex-1 flex-row items-center gap-2 rounded-control border bg-bg-card px-3 py-2"
                  style={{
                    flexBasis: '44%',
                    borderColor: selected ? theme.colors.accent.primary : theme.colors.border.light,
                  }}
                >
                  {option === 'system' ? (
                    <Monitor size={theme.iconSize.sm} color={theme.colors.text.secondary} />
                  ) : (
                    <View
                      className="h-4 w-4 rounded-full border"
                      style={{
                        backgroundColor: THEME_DEFINITIONS[option].palette.brandPrimary,
                        borderColor: theme.colors.border.light,
                      }}
                      accessible={false}
                    />
                  )}
                  <Text className="min-w-0 flex-1 text-sm text-text-primary">
                    {t(`settings.theme.options.${option}.label`)}
                  </Text>
                </SkinPressable>
              );
            })}
          </View>
        ) : null}
      </View>
    </FullScreenModal>
  );
}
