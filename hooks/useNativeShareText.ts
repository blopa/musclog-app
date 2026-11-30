import { useCallback } from 'react';
import { Share, type ShareContent, type ShareOptions } from 'react-native';

export type NativeShareTextContentExtras = Omit<
  Extract<ShareContent, { message: string }>,
  'message'
>;

export function useNativeShareText() {
  const shareText = useCallback(
    (message: string, contentExtras?: NativeShareTextContentExtras, options?: ShareOptions) => {
      return Share.share({ message, ...contentExtras }, options);
    },
    []
  );

  return { shareText };
}
