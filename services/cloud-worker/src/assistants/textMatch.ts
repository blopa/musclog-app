export const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export function containsEveryWord(text: string, wanted: string): boolean {
  const within = ` ${text}`;
  return wanted.split(' ').every((word) => within.includes(` ${word}`));
}
