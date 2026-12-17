export function truncateCodePoints(text: string, maxCodePoints: number): string {
  if (maxCodePoints <= 0) {
    return '';
  }

  return Array.from(text).slice(0, maxCodePoints).join('');
}
