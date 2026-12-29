import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useEffect } from 'react';

import type { AiProviderKind } from '@/constants/ai';
import { AiService } from '@/services/AiService';
import { handleError } from '@/utils/handleError';
import { MAX_MEAL_PHOTOS, photoLimit } from '@/utils/mealPhotoDraft';

const fallbackLimitForProvider = (aiProvider?: AiProviderKind | null): number =>
  aiProvider === 'hosted' ? photoLimit(1) : MAX_MEAL_PHOTOS;

export function useMealPhotoLimit(active: boolean, aiProvider?: AiProviderKind | null): number {
  const fallback = fallbackLimitForProvider(aiProvider);
  const [limit, setLimit] = useKeyedState<number>(() => fallback, [aiProvider]);

  useEffect(() => {
    if (!active) {
      return;
    }

    let cancelled = false;
    const read = async () => {
      try {
        const config = await AiService.getAiConfig();
        if (config?.provider === 'hosted') {
          const {
            loadHostedMaxImages,
            // eslint-disable-next-line @typescript-eslint/no-require-imports
          }: typeof import('@/utils/hostedImage') = require('@/utils/hostedImage');
          const providerMax = await loadHostedMaxImages();
          if (!cancelled) {
            setLimit(photoLimit(providerMax));
          }

          return;
        }

        if (!cancelled) {
          setLimit(config ? photoLimit(undefined) : fallbackLimitForProvider(aiProvider));
        }
      } catch (error) {
        handleError(error, 'useMealPhotoLimit', { showSnackbar: false });
        if (!cancelled) {
          setLimit(fallbackLimitForProvider(aiProvider));
        }
      }
    };

    void read();

    return () => {
      cancelled = true;
    };
  }, [active, aiProvider, setLimit]);

  return limit;
}
