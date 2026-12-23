import { useEffect, useState } from 'react';
import { addons } from 'storybook/preview-api';

import {
  ACTION_EVENT,
  type ChildMessage,
  displayableActionPayload,
  FRAME_MESSAGE_SOURCE,
  type FrameState,
  parseParentMessage,
} from './storyFrame';

function postToParent(message: ChildMessage) {
  window.parent.postMessage(message, window.location.origin);
}

export function useFrameState(fallback: FrameState): FrameState | null {
  const [state, setState] = useState<FrameState | null>(() =>
    window.parent === window ? fallback : null
  );

  useEffect(() => {
    if (window.parent === window) {
      return undefined;
    }

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) {
        return;
      }

      const message = parseParentMessage(event.data);
      if (message) {
        setState(message.state);
      }
    };

    const onAction = (payload: unknown) => {
      postToParent({
        source: FRAME_MESSAGE_SOURCE,
        type: 'action',
        payload: displayableActionPayload(payload),
      });
    };

    const channel = addons.getChannel();
    window.addEventListener('message', onMessage);
    channel.on(ACTION_EVENT, onAction);
    postToParent({ source: FRAME_MESSAGE_SOURCE, type: 'ready' });

    return () => {
      window.removeEventListener('message', onMessage);
      channel.off(ACTION_EVENT, onAction);
    };
  }, []);

  return state;
}
