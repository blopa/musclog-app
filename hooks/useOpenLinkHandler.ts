import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { OpenLinkKind } from '@/utils/openLink';
import { subscribePendingOpenLink, takePendingOpenLink } from '@/utils/openLinkInbox';

export function useOpenLinkHandler(kind: OpenLinkKind, onPayload: (payload: string) => void) {
  const handler = useRef(onPayload);
  useEffect(() => {
    handler.current = onPayload;
  }, [onPayload]);

  useFocusEffect(
    useCallback(() => {
      const drain = () => {
        const link = takePendingOpenLink(kind);
        if (link) {
          handler.current(link.payload);
        }
      };

      drain();
      return subscribePendingOpenLink(drain);
    }, [kind])
  );
}

export type IncomingOpenLink = { text: string; key: number };

export function useIncomingOpenLink(kind: OpenLinkKind, onArrive?: () => void) {
  const [incoming, setIncoming] = useState<IncomingOpenLink | null>(null);
  const counter = useRef(0);

  const receive = useCallback(
    (text: string) => {
      counter.current += 1;
      setIncoming({ text, key: counter.current });
      onArrive?.();
    },
    [onArrive]
  );
  useOpenLinkHandler(kind, receive);

  const clearIncoming = useCallback(() => setIncoming(null), []);

  return { incoming, clearIncoming };
}
