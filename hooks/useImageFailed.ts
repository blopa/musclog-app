import { useCallback, useState } from 'react';

export function useImageFailed(uri: string | null | undefined): {
  failed: boolean;
  onError: () => void;
} {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const onError = useCallback(() => {
    setFailedUri(uri ?? null);
  }, [uri]);

  return { failed: Boolean(uri) && failedUri === uri, onError };
}
