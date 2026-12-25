import { useCallback, useEffect, useMemo, useState } from 'react';

import { YearInReviewRepository } from '@/database/repositories/YearInReviewRepository';
import { useSettings } from '@/hooks/useSettings';
import { handleError } from '@/utils/handleError';
import { buildYearInReview } from '@/utils/yearInReview/engine';
import { buildYearStoryCards, type YearStoryCard } from '@/utils/yearInReview/storyCards';
import type { YearInReview, YearInReviewInput } from '@/utils/yearInReview/types';

type UseYearInReviewResult = {
  review: YearInReview | null;
  cards: YearStoryCard[];
  failed: boolean;
  retry: () => void;
};

export function useYearInReview(year: number, showWeight: boolean): UseYearInReviewResult {
  const [input, setInput] = useState<YearInReviewInput | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { intuitiveEatingMode } = useSettings();

  useEffect(() => {
    let cancelled = false;
    YearInReviewRepository.load(year, { includeWeight: showWeight })
      .then((loaded) => {
        if (!cancelled) {
          setInput(loaded);
        }
      })
      .catch((error: unknown) => {
        handleError(error, 'yearInReview.load');
        if (!cancelled) {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [year, showWeight, attempt]);

  const review = useMemo(() => {
    if (!input || input.year !== year) {
      return null;
    }

    const built = buildYearInReview(input);

    return intuitiveEatingMode ? { ...built, macroGrams: null } : built;
  }, [input, year, intuitiveEatingMode]);
  const cards = useMemo(
    () => (review ? buildYearStoryCards(review, { showWeight }) : []),
    [review, showWeight]
  );
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((value) => value + 1);
  }, []);

  return { review, cards, failed, retry };
}
