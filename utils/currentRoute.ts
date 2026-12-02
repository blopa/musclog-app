const MAX_ROUTE_LENGTH = 120;

let current = 'unknown';

export function setCurrentRoute(segments: readonly string[]): void {
  current = segments.length > 0 ? segments.join('/').slice(0, MAX_ROUTE_LENGTH) : 'root';
}

export function getCurrentRoute(): string {
  return current;
}
