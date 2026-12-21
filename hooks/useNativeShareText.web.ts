import { useCallback } from 'react';
import type { ShareAction, ShareContent, ShareOptions } from 'react-native';

import { downloadTextFile } from '@/utils/browserDownload';

export type NativeShareTextContentExtras = Omit<
  Extract<ShareContent, { message: string }>,
  'message'
>;

function sanitizeDownloadBasename(raw: string): string {
  const trimmed = raw
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return trimmed.length > 0 ? trimmed : 'share';
}

function buildDownloadBody(message: string, extras?: NativeShareTextContentExtras): string {
  const parts: string[] = [];
  if (extras?.title?.trim()) {
    parts.push(extras.title.trim());
  }

  if (message.trim()) {
    parts.push(message.trim());
  }

  if (extras?.url?.trim()) {
    parts.push(extras.url.trim());
  }

  return parts.join('\n\n');
}

export function useNativeShareText() {
  const shareText = useCallback(
    async (
      message: string,
      contentExtras?: NativeShareTextContentExtras,
      _options?: ShareOptions
    ): Promise<ShareAction> => {
      const shareData: ShareData = {
        title: contentExtras?.title,
        text: message,
        url: contentExtras?.url,
      };

      const canTryWebShare =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        (navigator.canShare == null || navigator.canShare(shareData));

      if (canTryWebShare) {
        try {
          await navigator.share(shareData);
          return { action: 'sharedAction' };
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') {
            return { action: 'dismissedAction' };
          }
        }
      }

      const body = buildDownloadBody(message, contentExtras);
      const basename =
        contentExtras?.title?.trim() ||
        _options?.subject?.trim() ||
        (contentExtras?.url?.trim() ? 'shared-link' : 'shared-text');
      downloadTextFile(
        `${sanitizeDownloadBasename(basename)}.txt`,
        body,
        'text/plain;charset=utf-8'
      );

      return { action: 'sharedAction' };
    },
    []
  );

  return { shareText };
}
