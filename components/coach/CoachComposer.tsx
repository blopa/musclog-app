import i18n, { type TFunction } from 'i18next';
import { Paperclip, Send as SendIcon } from 'lucide-react-native';
import { type ReactNode, useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Composer, type ComposerProps, type SendProps } from 'react-native-gifted-chat';

import { FieldSurface } from '@/components/skin/FieldSurface';
import { PlatedKey } from '@/components/skin/PlatedKey';
import { SkinBox } from '@/components/skin/SkinBox';
import type { ExtendedIMessage } from '@/hooks/useChatMessages';
import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/theme';
import { isPlated } from '@/utils/skin';

export const renderCoachSend = (
  props: SendProps<ExtendedIMessage>,
  theme: Theme,
  composerSeedText: string | null,
  hasAttachedImage: boolean,
  isSending: boolean
) => {
  const effectiveText = (composerSeedText ?? props.text ?? '').trim();
  const isEmpty = !effectiveText && !hasAttachedImage;
  const isDisabled = isEmpty || isSending;
  const isKeyDisabled = isEmpty && !isSending;

  return (
    <View className="ml-[8px] items-center justify-center self-end">
      {isPlated(theme.skin) ? (
        <PlatedKey
          face={theme.size['12']}
          tone="primary"
          radius={theme.borderRadius.control}
          accessibilityLabel={i18n.t('common.a11y.send')}
          busy={isSending}
          disabled={isKeyDisabled}
          onPress={() => props.onSend?.({ text: effectiveText }, true)}
        >
          {(ink) =>
            isSending ? (
              <ActivityIndicator size="small" color={ink} />
            ) : (
              <SendIcon size={theme.iconSize.lg} color={ink} />
            )
          }
        </PlatedKey>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={i18n.t('common.a11y.send')}
          onPress={() => {
            if (!isDisabled && props.onSend) {
              props.onSend({ text: effectiveText }, true);
            }
          }}
          disabled={isDisabled}
          className="h-12 w-12 items-center justify-center rounded-full active:scale-90"
          style={{
            backgroundColor: isDisabled ? theme.colors.border.light : theme.colors.accent.primary,
            opacity: isDisabled ? 0.5 : 1,
          }}
        >
          {isSending ? (
            <ActivityIndicator size="small" color={theme.colors.text.tertiary} />
          ) : (
            <SendIcon
              size={theme.iconSize.lg}
              color={isDisabled ? theme.colors.text.tertiary : theme.colors.text.onAccent}
            />
          )}
        </Pressable>
      )}
    </View>
  );
};

function ComposerField({ children }: { children: ReactNode }) {
  const { skin } = useTheme();

  return isPlated(skin) ? (
    <FieldSurface className="flex-1" faceClassName="flex-row items-center pl-1">
      {children}
    </FieldSurface>
  ) : (
    <SkinBox
      nested
      className="flex-1 flex-row items-center rounded-card border border-border-light bg-bg-card pl-[4px]"
    >
      {children}
    </SkinBox>
  );
}

type ComposerPropsWithText = ComposerProps & {
  text?: string;
  onTextChanged?: (text: string) => void;
};

function SeededComposer({
  props,
  t,
  theme,
  seedText,
  clearSeedText,
  onAttachFile,
  isImageAttachmentEnabled,
  resetKey,
}: {
  props: ComposerProps;
  t: TFunction;
  theme: Theme;
  seedText: string | null;
  clearSeedText: () => void;
  onAttachFile: () => void;
  isImageAttachmentEnabled: boolean;
  resetKey: number;
}) {
  const styles = getComposerStyles(theme);
  const propsWithText = props as ComposerPropsWithText;

  useEffect(() => {
    if (seedText == null) {
      return;
    }

    propsWithText.textInputProps?.onChangeText?.(seedText);
    propsWithText.onTextChanged?.(seedText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedText]);

  const text = seedText !== null ? seedText : propsWithText.text;
  const onTextChanged = (newText: string) => {
    if (seedText !== null) {
      clearSeedText();
    }

    propsWithText.onTextChanged?.(newText);
    propsWithText.textInputProps?.onChangeText?.(newText);
  };

  return (
    <ComposerField>
      {isImageAttachmentEnabled ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.attachFile')}
          onPress={onAttachFile}
          className="mr-2 items-center justify-center p-2 active:scale-90"
          style={({ pressed }) => ({
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Paperclip size={theme.iconSize.md} color={theme.colors.text.tertiary} />
        </Pressable>
      ) : null}
      <Composer
        key={resetKey}
        {...({ ...props, text, onTextChanged } as ComposerProps)}
        textInputProps={{
          ...props.textInputProps,
          onChangeText: onTextChanged,
          style: [styles.composerTextInput, props.textInputProps?.style],
          placeholder: t('coach.placeholder'),
          placeholderTextColor: theme.colors.text.tertiary,
          multiline: true,
        }}
      />
    </ComposerField>
  );
}

export const renderComposer = (
  props: ComposerProps,
  t: TFunction,
  theme: Theme,
  seedText: string | null,
  clearSeedText: () => void,
  onAttachFile: () => void,
  isImageAttachmentEnabled: boolean,
  resetKey: number
) => (
  <SeededComposer
    props={props}
    t={t}
    theme={theme}
    seedText={seedText}
    clearSeedText={clearSeedText}
    onAttachFile={onAttachFile}
    isImageAttachmentEnabled={isImageAttachmentEnabled}
    resetKey={resetKey}
  />
);

// react-native-gifted-chat takes style objects for these, not className.
const getComposerStyles = (theme: Theme) =>
  StyleSheet.create({
    composerTextInput: {
      fontSize: theme.typography.fontSize.base,
      color: theme.colors.text.primary,
      marginTop: theme.spacing.padding.sm,
      marginBottom: theme.spacing.padding.sm,
    },
  });
