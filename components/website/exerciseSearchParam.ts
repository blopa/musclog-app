export const MAX_EXERCISE_QUERY_LENGTH = 100;

export function exerciseSearchFromQuery(queryString: string): string {
  let value: string | null;

  try {
    value = new URLSearchParams(queryString).get('q');
  } catch {
    return '';
  }

  const trimmed = (value ?? '').trim();

  return trimmed.length > MAX_EXERCISE_QUERY_LENGTH ? '' : trimmed;
}

export function exerciseSearchPath(name: string): string {
  return `/exercises?q=${encodeURIComponent(name)}`;
}
