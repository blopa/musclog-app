import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { useSnackbar } from '@/context/SnackbarContext';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import type { IncomingOpenLink } from '@/hooks/useOpenLinkHandler';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { buildExternalChatUrl, type ExternalTarget } from '@/utils/aiOnboarding/instructions';
import { systemConfirmsCopy } from '@/utils/clipboardFeedback';
import { handleError } from '@/utils/handleError';
import { pickTextFile } from '@/utils/pickTextFile';

export type ExternalHandoffCopy = {
  intro: string;
  steps: readonly [string, string, string];
  leaveSection: string;
  openChatgpt: string;
  openClaude: string;
  copy: string;
  share: string;
  fallback: string;
  privacy: string;
  backSection: string;
  importFile: string;
  pasteJson: string;
  noFile: string;
  copiedPaste: string;
  copied: string;
  fileRead: string;
  tooLarge: string;
  linkError?: string;
};

export const SHARED_HANDOFF_COPY = {
  leaveSection: 'common.externalAssistant.leaveSection',
  openChatgpt: 'common.externalAssistant.openChatgpt',
  openClaude: 'common.externalAssistant.openClaude',
  copy: 'common.externalAssistant.copy',
  share: 'common.externalAssistant.share',
  fallback: 'common.externalAssistant.fallback',
  privacy: 'common.externalAssistant.privacy',
  pasteJson: 'common.externalAssistant.pasteJson',
  copiedPaste: 'common.externalAssistant.copiedPaste',
  copied: 'common.externalAssistant.copied',
  fileRead: 'common.externalAssistant.errors.fileRead',
} as const satisfies Partial<ExternalHandoffCopy>;

export const EMPTY_IMPORT_ERROR_KEY = 'common.externalAssistant.errors.empty';

type ExternalAssistantImportOptions = {
  buildInstructions: () => string | Promise<string>;
  maxBytes: number;
  accept: (text: string) => string | null | Promise<string | null>;
  copy: Pick<ExternalHandoffCopy, 'copiedPaste' | 'copied' | 'fileRead' | 'tooLarge' | 'linkError'>;
  scope: string;
  visible: boolean;
  incoming?: IncomingOpenLink | null;
  onLeave?: () => void | Promise<void>;
};

export function useExternalAssistantImport({
  buildInstructions,
  maxBytes,
  accept,
  copy,
  scope,
  visible,
  incoming = null,
  onLeave,
}: ExternalAssistantImportOptions) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { shareText } = useNativeShareText();

  const [pasteOpen, setPasteOpen] = useSubModalVisibility(visible);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState(false);

  const latest = useRef({ accept, buildInstructions, copy, onLeave });
  useEffect(() => {
    latest.current = { accept, buildInstructions, copy, onLeave };
  });
  const isReading = useRef(false);
  const handledLinkKey = useRef<number | null>(null);

  const loadInstructions = useCallback(async (): Promise<string | null> => {
    try {
      return await latest.current.buildInstructions();
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, `${scope}.instructions`);
      return null;
    }
  }, [scope]);

  const copyToClipboard = useCallback(
    async (instructions: string): Promise<boolean> => {
      try {
        await Clipboard.setStringAsync(instructions);
        return true;
      } catch (error) {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(error, `${scope}.copy`);
        return false;
      }
    },
    [scope]
  );

  const open = async (target: ExternalTarget) => {
    setFallbackNotice(false);
    const instructions = await loadInstructions();
    if (instructions === null) {
      setFallbackNotice(true);
      return;
    }

    const copied = await copyToClipboard(instructions);
    await latest.current.onLeave?.();
    if (copied) {
      showSnackbar('success', t(copy.copiedPaste), { duration: 4000 });
    }

    try {
      await Linking.openURL(buildExternalChatUrl(target, instructions).url);
    } catch {
      setFallbackNotice(true);
    }
  };

  const copyOnly = async () => {
    setFallbackNotice(false);
    const instructions = await loadInstructions();
    if (instructions !== null && (await copyToClipboard(instructions))) {
      if (!systemConfirmsCopy()) {
        showSnackbar('success', t(copy.copied));
      }
    } else {
      setFallbackNotice(true);
    }
  };

  const share = async () => {
    const instructions = await loadInstructions();
    if (instructions === null) {
      return;
    }

    try {
      await shareText(instructions);
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, `${scope}.share`);
    }
  };

  const acceptText = useCallback(async (text: string): Promise<string | null> => {
    if (isReading.current) {
      return null;
    }

    isReading.current = true;
    try {
      return await latest.current.accept(text);
    } finally {
      isReading.current = false;
    }
  }, []);

  const acceptIncoming = useCallback(
    async (link: IncomingOpenLink) => {
      const problem = await acceptText(link.text);
      const key = latest.current.copy.linkError;
      setLinkError(problem && key ? t(key, { reason: problem }) : null);
    },
    [acceptText, t]
  );

  useEffect(() => {
    if (!visible || !incoming || handledLinkKey.current === incoming.key) {
      return;
    }

    handledLinkKey.current = incoming.key;
    void acceptIncoming(incoming);
  }, [visible, incoming, acceptIncoming]);

  const importFile = async () => {
    setFileError(null);
    setLinkError(null);
    try {
      const picked = await pickTextFile({ maxBytes });
      if (picked.status === 'cancelled') {
        return;
      }

      setFileError(picked.status === 'tooLarge' ? t(copy.tooLarge) : await acceptText(picked.text));
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, `${scope}.importFile`);
      setFileError(t(copy.fileRead));
    }
  };

  const submitPasted = async (text: string) => {
    const error = await acceptText(text);
    setPasteError(error);
    if (!error) {
      setPasteOpen(false);
    }
  };

  const openPaste = () => {
    setPasteError(null);
    setLinkError(null);
    setPasteOpen(true);
  };

  const reset = () => {
    setFileError(null);
    setLinkError(null);
    setFallbackNotice(false);
  };

  return {
    open,
    copyOnly,
    share,
    importFile,
    openPaste,
    reset,
    fileError,
    linkError,
    fallbackNotice,
    pasteSheetProps: {
      visible: pasteOpen,
      onClose: () => setPasteOpen(false),
      onSubmit: submitPasted,
      error: pasteError,
    },
  };
}
