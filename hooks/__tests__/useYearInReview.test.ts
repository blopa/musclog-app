/**
 * @jest-environment jsdom
 */

import { renderHook, waitFor } from '@testing-library/react';

import { YearInReviewRepository } from '@/database/repositories/YearInReviewRepository';
import { useYearInReview } from '@/hooks/useYearInReview';
import { buildYearInReview } from '@/utils/yearInReview/engine';
import { buildYearStoryCards } from '@/utils/yearInReview/storyCards';

let mockIntuitiveEatingMode = false;

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: mockIntuitiveEatingMode }),
}));
jest.mock('@/database/repositories/YearInReviewRepository', () => ({
  YearInReviewRepository: { load: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/yearInReview/engine', () => ({ buildYearInReview: jest.fn() }));
jest.mock('@/utils/yearInReview/storyCards', () => ({ buildYearStoryCards: jest.fn(() => []) }));

const macroGrams = { protein: 45_000, carbs: 130_000, fat: 40_000 };

beforeEach(() => {
  jest.mocked(YearInReviewRepository.load).mockResolvedValue({ year: 2026 } as never);
  jest.mocked(buildYearInReview).mockReturnValue({ year: 2026, macroGrams } as never);
});

describe('useYearInReview', () => {
  it.each([
    [false, macroGrams],
    [true, null],
  ])('with intuitive mode %s hands on macro totals %j', async (intuitive, expected) => {
    mockIntuitiveEatingMode = intuitive;

    const { result } = renderHook(() => useYearInReview(2026, false));

    await waitFor(() => expect(result.current.review).not.toBeNull());
    expect(result.current.review?.macroGrams).toEqual(expected);
    expect(buildYearStoryCards).toHaveBeenLastCalledWith(result.current.review, {
      showWeight: false,
    });
  });
});
