export const YEAR_REVIEW_SEASON_START_MONTH = 11;
export const YEAR_REVIEW_SEASON_END_MONTH = 0;

export function yearReviewSeason(now: Date): { active: boolean; year: number } {
  const month = now.getMonth();
  const currentYear = now.getFullYear();

  if (month === YEAR_REVIEW_SEASON_START_MONTH) {
    return { active: true, year: currentYear };
  }

  if (month === YEAR_REVIEW_SEASON_END_MONTH) {
    return { active: true, year: currentYear - 1 };
  }

  return { active: false, year: currentYear - 1 };
}
