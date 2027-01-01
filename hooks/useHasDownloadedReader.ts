import { useEffect, useSyncExternalStore } from 'react';

import { textReader } from '@/services/textReader';
import { inBackground } from '@/utils/inBackground';

export function useHasDownloadedReader(): boolean {
  const hasReader = useSyncExternalStore(
    textReader.subscribe,
    textReader.hasDownloadedReader,
    textReader.hasDownloadedReader
  );

  useEffect(() => {
    inBackground(textReader.refresh(), 'useHasDownloadedReader.refresh');
  }, []);

  return hasReader;
}
