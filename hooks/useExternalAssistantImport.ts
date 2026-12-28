import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { useSnackbar } from '@/context/SnackbarContext';
import { useCopyText } from '@/hooks/useCopyText';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import type { IncomingOpenLink } from '@/hooks/useOpenLinkHandler';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { buildExternalChatUrl, type ExternalTarget } from '@/utils/aiOnboarding/instructions';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { isAssistantInstructions } from '@/utils/openLinkInstructions';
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
  replaceIncomingWhileReading?: boolean;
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
  replaceIncomingWhileReading = false,
  onLeave,
}: ExternalAssistantImportOptions) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const copyText = useCopyText();
  const { shareText } = useNativeShareText();

  const [pasteOpen, setPasteOpen] = useSubModalVisibility(visible);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [settledLinkKey, setSettledLinkKey] = useState<number | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState(false);

  const latest = useRef({
    accept,
    buildInstructions,
    copy,
    onLeave,
    replaceIncomingWhileReading,
    visible,
  });
  useEffect(() => {
    latest.current = {
      accept,
      buildInstructions,
      copy,
      onLeave,
      replaceIncomingWhileReading,
      visible,
    };
  });
  const activeRead = useRef<symbol | null>(null);
  const pasteAttempt = useRef<symbol | null>(null);
  const handledLinkKey = useRef<number | null>(null);

  const loadInstructions = useCallback(async (): Promise<string | null> => {
    try {
      return await latest.current.buildInstructions();
    } catch (error) {
      handleError(error, `${scope}.instructions`);
      return null;
    }
  }, [scope]);

  const copyToClipboard = useCallback(
    async (write: () => Promise<unknown>): Promise<boolean> => {
      try {
        await write();
        return true;
      } catch (error) {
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

    const copied = await copyToClipboard(() => Clipboard.setStringAsync(instructions));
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
    const copied =
      instructions !== null &&
      (await copyToClipboard(() => copyText(instructions, t(copy.copied))));
    if (!copied) {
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
      handleError(error, `${scope}.share`);
    }
  };

  const acceptText = useCallback(
    async (text: string, replacePending = false): Promise<string | null> => {
      if (activeRead.current && !replacePending) {
        return null;
      }

      const token = Symbol('assistant-import');
      activeRead.current = token;
      try {
        return await latest.current.accept(text);
      } finally {
        if (activeRead.current === token) {
          activeRead.current = null;
        }
      }
    },
    []
  );

  const acceptIncoming = useCallback(
    async (link: IncomingOpenLink) => {
      try {
        const problem = await acceptText(link.text, latest.current.replaceIncomingWhileReading);
        const key = latest.current.copy.linkError;
        if (handledLinkKey.current === link.key) {
          setLinkError(problem && key ? t(key, { reason: problem }) : null);
        }
      } finally {
        if (handledLinkKey.current === link.key) {
          setSettledLinkKey(link.key);
        }
      }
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

  const pasteFromClipboard = async () => {
    if (activeRead.current) {
      return;
    }

    const attempt = Symbol('assistant-paste');
    pasteAttempt.current = attempt;
    const isAbandoned = () => pasteAttempt.current !== attempt || !latest.current.visible;

    const clipboard = await Clipboard.getStringAsync().catch((error: unknown) => {
      handleError(error, 'externalAssistant.readClipboard', { showSnackbar: false });
      return '';
    });
    if (isAbandoned()) {
      return;
    }

    let problem: string | null = null;
    if (clipboard.trim() && !isAssistantInstructions(clipboard)) {
      problem = await acceptText(clipboard);
      if (!problem || isAbandoned()) {
        return;
      }
    }

    setPasteText(clipboard);
    setPasteError(problem);
    setPasteOpen(true);
  };

  const openPaste = () => {
    setLinkError(null);
    inBackground(pasteFromClipboard(), `${scope}.paste`);
  };

  const reset = () => {
    pasteAttempt.current = null;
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
    isReadingIncoming: visible && !!incoming && incoming.key !== settledLinkKey,
    fallbackNotice,
    pasteSheetProps: {
      visible: pasteOpen,
      text: pasteText,
      onChangeText: (text: string) => {
        setPasteText(text);
        setPasteError(null);
      },
      onClose: () => setPasteOpen(false),
      onSubmit: submitPasted,
      error: pasteError,
    },
  };
}
