export const MAX_JSON_DEPTH = 32;

export function isNestedTooDeep(text: string): boolean {
  let depth = 0;
  let isInString = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (isInString) {
      if (character === '\\') {
        index += 1;
      } else if (character === '"') {
        isInString = false;
      }
    } else if (character === '"') {
      isInString = true;
    } else if (character === '{' || character === '[') {
      depth += 1;

      if (depth > MAX_JSON_DEPTH) {
        return true;
      }
    } else if (character === '}' || character === ']') {
      depth -= 1;
    }
  }

  return false;
}

export function parseBoundedJson(text: string): unknown {
  if (isNestedTooDeep(text)) {
    return undefined;
  }

  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
