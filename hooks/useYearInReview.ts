import { useCallback, useEffect, useMemo, useState } from 'react';

import { YearInReviewRepository } from '@/database/repositories/YearInReviewRepository';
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

  useEffect(() => {
    let cancelled = false;
    YearInReviewRepository.load(year, { includeWeight: showWeight })
      .then((loaded) => {
        if (!cancelled) {
          setInput(loaded);
        }
      })
      .catch((error: unknown) => {
        void handleError(error, 'yearInReview.load');
        if (!cancelled) {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [year, showWeight, attempt]);

  const review = useMemo(
    () => (input && input.year === year ? buildYearInReview(input) : null),
    [input, year]
  );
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
