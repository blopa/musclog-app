import type { ConnectRequest } from './gateway';

const NAMES = new Map([
  ['claude.ai', 'Claude'],
  ['claude.com', 'Claude'],
  ['chatgpt.com', 'ChatGPT'],
]);
const MAX_NAME_LENGTH = 40;

export const isKnownHost = (host: string): boolean => NAMES.has(host);

export function assistantName({
  redirectHost,
  isOnThisComputer,
  clientName,
}: Omit<ConnectRequest, 'request'>): string | null {
  if (!isOnThisComputer) {
    return NAMES.get(redirectHost) ?? null;
  }

  const claimed = clientName.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim();
  return `${claimed.slice(0, MAX_NAME_LENGTH) || 'MCP'} (localhost)`;
}
