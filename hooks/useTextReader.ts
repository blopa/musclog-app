import { useEffect, useSyncExternalStore } from 'react';

import { textReader } from '@/services/textReader';
import { inBackground } from '@/utils/inBackground';

export function useTextReader(): { canReadText: boolean; hasDownloadedReader: boolean } {
  const canReadText = useSyncExternalStore(
    textReader.subscribe,
    textReader.getSnapshot,
    textReader.getSnapshot
  );
  const hasDownloadedReader = useSyncExternalStore(
    textReader.subscribe,
    textReader.hasDownloadedReader,
    textReader.hasDownloadedReader
  );

  useEffect(() => {
    inBackground(textReader.refresh(), 'useTextReader.refresh');
  }, []);

  return { canReadText, hasDownloadedReader };
}
