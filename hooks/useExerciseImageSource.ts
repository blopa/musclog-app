import { useEffect, useState } from 'react';
import { ImageSourcePropType } from 'react-native';

import { FALLBACK_EXERCISE_IMAGE } from '@/utils/exerciseImage';
import { getCachedExerciseImageUri } from '@/utils/exerciseImageCache';

export function useExerciseImageSource(imageUrl: string | null | undefined): ImageSourcePropType {
  const [source, setSource] = useState<ImageSourcePropType>(FALLBACK_EXERCISE_IMAGE);

  useEffect(() => {
    const resolve = (): (() => void) | void => {
      if (!imageUrl?.trim()) {
        setSource(FALLBACK_EXERCISE_IMAGE);
        return;
      }

      if (imageUrl.startsWith('file://')) {
        setSource({ uri: imageUrl });
        return;
      }

      if (imageUrl.startsWith('http')) {
        let cancelled = false;
        getCachedExerciseImageUri(imageUrl).then((cachedUri) => {
          if (cancelled) {
            return;
          }

          setSource(cachedUri ? { uri: cachedUri } : FALLBACK_EXERCISE_IMAGE);
        });
        return () => {
          cancelled = true;
        };
      }

      setSource({ uri: imageUrl });
    };

    return resolve();
  }, [imageUrl]);

  return source;
}
