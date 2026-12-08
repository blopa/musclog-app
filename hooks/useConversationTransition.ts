import { useEffect, useRef } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export const CONVERSATION_ORDER = ['general', 'exercise', 'nutrition'] as const;
export const CONVERSATION_FADE_MS = 220;
export const CONVERSATION_SLIDE_DISTANCE = 20;

export function conversationSlideDirection(from: string | null, to: string): -1 | 0 | 1 {
  const fromIndex = from === null ? -1 : CONVERSATION_ORDER.indexOf(from as never);
  const toIndex = CONVERSATION_ORDER.indexOf(to as never);
  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) {
    return 0;
  }

  return toIndex > fromIndex ? 1 : -1;
}

export function useConversationTransition(context: string, isLoading: boolean) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0);
  const offset = useSharedValue(0);
  const previousContext = useRef<string | null>(null);

  useEffect(() => {
    if (isLoading) {
      opacity.value = 0;
      return;
    }

    const direction = conversationSlideDirection(previousContext.current, context);
    previousContext.current = context;

    if (reduceMotion) {
      opacity.value = 1;
      offset.value = 0;
      return;
    }

    offset.value = direction * CONVERSATION_SLIDE_DISTANCE;
    const timing = { duration: CONVERSATION_FADE_MS, easing: Easing.out(Easing.cubic) };
    opacity.value = withTiming(1, timing);
    offset.value = withTiming(0, timing);
  }, [isLoading, context, reduceMotion, opacity, offset]);

  return useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: offset.value }],
  }));
}
