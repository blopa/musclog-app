export const MUSCLOG_FIRST_YEAR = 2024;

export function copyrightYears(currentYear: number): string {
  return currentYear > MUSCLOG_FIRST_YEAR
    ? `${MUSCLOG_FIRST_YEAR}–${currentYear}`
    : `${MUSCLOG_FIRST_YEAR}`;
}
