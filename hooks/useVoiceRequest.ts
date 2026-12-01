import { useCallback, useEffect, useRef } from 'react';

export function useVoiceRequest(abandonEstimate: () => void) {
  const generation = useRef(0);
  const controller = useRef<AbortController | null>(null);

  const abandon = useCallback(() => {
    generation.current += 1;
    controller.current?.abort();
    controller.current = null;
    abandonEstimate();
  }, [abandonEstimate]);

  useEffect(() => abandon, [abandon]);

  const capture = useCallback(() => {
    const captured = generation.current;

    return () => captured === generation.current;
  }, []);

  const start = useCallback(() => {
    abandon();
    const next = new AbortController();
    controller.current = next;

    return { signal: next.signal, isCurrent: capture() };
  }, [abandon, capture]);

  return { abandon, capture, start };
}
