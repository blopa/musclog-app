import { useEffect, useMemo, useState } from 'react';
import { ImageSourcePropType } from 'react-native';

import { FALLBACK_EXERCISE_IMAGE } from '@/utils/exerciseImage';
import { getCachedExerciseImageUri } from '@/utils/exerciseImageCache';

interface ResolvedRemoteSource {
  imageUrl: string;
  source: ImageSourcePropType;
}

export function useExerciseImageSource(imageUrl: string | null | undefined): ImageSourcePropType {
  const [remote, setRemote] = useState<ResolvedRemoteSource | null>(null);

  useEffect(() => {
    if (!imageUrl?.trim() || imageUrl.startsWith('file://') || !imageUrl.startsWith('http')) {
      return;
    }

    let cancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    getCachedExerciseImageUri(imageUrl).then((cachedUri) => {
      if (cancelled) {
        return;
      }

      setRemote({
        imageUrl,
        source: cachedUri ? { uri: cachedUri } : FALLBACK_EXERCISE_IMAGE,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  return useMemo<ImageSourcePropType>(() => {
    if (!imageUrl?.trim()) {
      return FALLBACK_EXERCISE_IMAGE;
    }

    if (imageUrl.startsWith('file://')) {
      return { uri: imageUrl };
    }

    if (imageUrl.startsWith('http')) {
      return remote?.imageUrl === imageUrl ? remote.source : FALLBACK_EXERCISE_IMAGE;
    }

    return { uri: imageUrl };
  }, [imageUrl, remote]);
}
