import { useEffect, useSyncExternalStore } from 'react';

import { textReader } from '@/services/textReader';
import { inBackground } from '@/utils/inBackground';

export function useCanReadText(): boolean {
  const canReadText = useSyncExternalStore(
    textReader.subscribe,
    textReader.getSnapshot,
    textReader.getSnapshot
  );

  useEffect(() => {
    inBackground(textReader.refresh(), 'useCanReadText.refresh');
  }, []);

  return canReadText;
}
