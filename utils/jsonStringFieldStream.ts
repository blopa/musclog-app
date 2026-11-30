const FENCE = '```json';
const SIMPLE_ESCAPES: Record<string, string> = {
  '"': '"',
  '\\': '\\',
  '/': '/',
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
};

type Scan<T> = { done: true; value: T; end: number } | { done: false };

const WHITESPACE = /\s/;

function skipWhitespace(raw: string, from: number): number {
  let i = from;
  while (i < raw.length && WHITESPACE.test(raw[i])) {
    i += 1;
  }

  return i;
}

function decodeString(raw: string, start: number): { value: string; end: number; closed: boolean } {
  let value = '';
  let i = start + 1;
  while (i < raw.length) {
    const char = raw[i];
    if (char === '"') {
      return { value, end: i + 1, closed: true };
    }

    if (char !== '\\') {
      value += char;
      i += 1;
      continue;
    }

    const next = raw[i + 1];
    if (next === undefined) {
      break;
    }

    if (next === 'u') {
      const hex = raw.slice(i + 2, i + 6);
      if (hex.length < 4) {
        break;
      }

      const code = Number.parseInt(hex, 16);
      if (Number.isNaN(code)) {
        value += '\\u';
        i += 2;
        continue;
      }

      value += String.fromCharCode(code);
      i += 6;
      continue;
    }

    value += SIMPLE_ESCAPES[next] ?? next;
    i += 2;
  }

  return { value, end: raw.length, closed: false };
}

function skipValue(raw: string, from: number): Scan<null> {
  const start = skipWhitespace(raw, from);
  if (start >= raw.length) {
    return { done: false };
  }

  const first = raw[start];
  if (first === '"') {
    const { end, closed } = decodeString(raw, start);
    return closed ? { done: true, value: null, end } : { done: false };
  }

  if (first === '{' || first === '[') {
    let depth = 0;
    let i = start;
    while (i < raw.length) {
      const char = raw[i];
      if (char === '"') {
        const { end, closed } = decodeString(raw, i);
        if (!closed) {
          return { done: false };
        }

        i = end;
        continue;
      }

      if (char === '{' || char === '[') {
        depth += 1;
      } else if (char === '}' || char === ']') {
        depth -= 1;
        if (depth === 0) {
          return { done: true, value: null, end: i + 1 };
        }
      }

      i += 1;
    }

    return { done: false };
  }

  let i = start;
  while (i < raw.length && raw[i] !== ',' && raw[i] !== '}') {
    i += 1;
  }

  return i < raw.length ? { done: true, value: null, end: i } : { done: false };
}

function withoutDanglingSurrogate(value: string): string {
  const last = value.charCodeAt(value.length - 1);
  return last >= 0xd800 && last <= 0xdbff ? value.slice(0, -1) : value;
}

export function readJsonStringField(raw: string, field: string): string {
  let text = raw.trimStart();
  if (text.startsWith('`')) {
    if (text.length < FENCE.length && FENCE.startsWith(text.toLowerCase())) {
      return '';
    }

    text = text.replace(/^```(?:json)?\s*/i, '');
  }

  if (!text) {
    return '';
  }

  if (text[0] !== '{') {
    return text;
  }

  let i = 1;
  while (i < text.length) {
    i = skipWhitespace(text, i);
    if (text[i] === ',') {
      i = skipWhitespace(text, i + 1);
    }

    if (i >= text.length || text[i] === '}') {
      return '';
    }

    if (text[i] !== '"') {
      return '';
    }

    const key = decodeString(text, i);
    if (!key.closed) {
      return '';
    }

    i = skipWhitespace(text, key.end);
    if (text[i] !== ':') {
      return '';
    }

    i = skipWhitespace(text, i + 1);
    if (key.value === field) {
      if (text[i] !== '"') {
        return '';
      }

      const value = decodeString(text, i);
      return value.closed ? value.value : withoutDanglingSurrogate(value.value);
    }

    const skipped = skipValue(text, i);
    if (!skipped.done) {
      return '';
    }

    i = skipped.end;
  }

  return '';
}

export type JsonStringFieldReader = {
  push: (chunk: string) => string;
  raw: () => string;
};

export function createJsonStringFieldReader(field: string): JsonStringFieldReader {
  let raw = '';

  return {
    push: (chunk) => {
      raw += chunk;
      return readJsonStringField(raw, field);
    },
    raw: () => raw,
  };
}
