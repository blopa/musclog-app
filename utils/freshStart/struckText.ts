export type StruckSegment = { text: string; struck: boolean };

const DELIMITER = '~~';

export function parseStruckText(line: string): StruckSegment[] {
  let parts = line.split(DELIMITER);
  if (parts.length % 2 === 0) {
    parts = [
      ...parts.slice(0, -2),
      `${parts[parts.length - 2]}${DELIMITER}${parts[parts.length - 1]}`,
    ];
  }

  return parts
    .map((text, index) => ({ text, struck: index % 2 === 1 }))
    .filter((segment) => segment.text !== '');
}

export function struckSpokenLabel(line: string): string {
  return parseStruckText(line)
    .filter((segment) => !segment.struck)
    .map((segment) => segment.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidStruckLine(line: string): boolean {
  const segments = parseStruckText(line);
  const hasStruck = segments.some((segment) => segment.struck && segment.text.trim() !== '');
  const hasPlain = segments.some((segment) => !segment.struck && segment.text.trim() !== '');
  return hasStruck && hasPlain;
}
