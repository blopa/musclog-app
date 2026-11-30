const NOT_QUANTITIES = [
  /\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?/g,
  /\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g,
  /\b\d{1,2}:\d{2}\b/g,
];

const FIGURE = /\d+(?:[.,\u00a0\u202f]\d{3})*(?:[.,]\d+)?/g;

const MAX_COUNTING_NUMBER = 10;

function isYear(value: number, written: string): boolean {
  return /^\d{4}$/.test(written) && value >= 1900 && value <= 2100;
}

function readingsOf(written: string): number[] {
  const values = new Set<number>();
  const compact = written.replace(/[\u00a0\u202f]/g, '');
  const add = (text: string) => {
    const value = Number(text);
    if (Number.isFinite(value)) {
      values.add(value);
    }
  };

  add(compact.replace(/,/g, ''));
  add(compact.replace(/\./g, '').replace(',', '.'));
  if (/^\d+[.,]\d+$/.test(compact)) {
    add(compact.replace(',', '.'));
  }

  return [...values];
}

function figuresIn(text: string): { written: string; readings: number[] }[] {
  let cleaned = text;
  for (const pattern of NOT_QUANTITIES) {
    cleaned = cleaned.replace(pattern, ' ');
  }

  return [...cleaned.matchAll(FIGURE)].map((match) => {
    const written = match[0].trim();
    return { written, readings: readingsOf(written) };
  });
}

function matches(figure: number, data: number): boolean {
  const roundingSlack = Number.isInteger(figure) ? 0.5 : 0.05;
  return Math.abs(figure - data) <= Math.max(0.01 * Math.abs(data), roundingSlack);
}

export function ungroundedFigures(text: string, data: string): string[] {
  const known = figuresIn(data).flatMap((figure) => figure.readings);
  const listed: string[] = [];

  for (const figure of figuresIn(text)) {
    const [first] = figure.readings;
    if (first === undefined) {
      continue;
    }

    const isCount = figure.readings.some(
      (value) => Number.isInteger(value) && value <= MAX_COUNTING_NUMBER
    );
    if (isCount || isYear(first, figure.written)) {
      continue;
    }

    const grounded = figure.readings.some((value) => known.some((data) => matches(value, data)));
    if (!grounded && !listed.includes(figure.written)) {
      listed.push(figure.written);
    }
  }

  return listed;
}
