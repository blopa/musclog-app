import { useEffect, useEffectEvent, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { addons } from 'storybook/preview-api';

import type { DeviceFrameProps } from './DeviceFrame';
import {
  ACTION_EVENT,
  FRAME_MESSAGE_SOURCE,
  frameUrl,
  type ParentMessage,
  parseChildMessage,
} from './storyFrame';

export const SUPPORTS_DEVICE_FRAME = true;

const BEZEL_WIDTH = 2;

export function DeviceFrame({ storyId, width, height, borderColor, state }: DeviceFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const readyRef = useRef(false);
  const src = useMemo(() => frameUrl(window.location.href, storyId), [storyId]);
  const stateKey = JSON.stringify(state);

  const sendState = useEffectEvent(() => {
    const target = frameRef.current?.contentWindow;
    if (!target || !readyRef.current) {
      return;
    }

    const message: ParentMessage = { source: FRAME_MESSAGE_SOURCE, type: 'state', state };
    target.postMessage(message, window.location.origin);
  });

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== frameRef.current?.contentWindow
      ) {
        return;
      }

      const message = parseChildMessage(event.data);
      if (!message) {
        return;
      }

      if (message.type === 'ready') {
        readyRef.current = true;
        sendState();

        return;
      }

      addons.getChannel().emit(ACTION_EVENT, message.payload);
    };

    window.addEventListener('message', onMessage);

    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    readyRef.current = false;
  }, [storyId]);

  useEffect(() => {
    sendState();
  }, [stateKey]);

  return (
    <View
      style={{
        width: width + BEZEL_WIDTH * 2,
        height: height + BEZEL_WIDTH * 2,
        overflow: 'hidden',
        borderRadius: 28,
        borderWidth: BEZEL_WIDTH,
        borderColor,
      }}
    >
      <iframe
        ref={frameRef}
        key={storyId}
        src={src}
        title="Story preview on the selected device"
        style={{ width, height, border: 0, display: 'block', flexShrink: 0 }}
      />
    </View>
  );
}
