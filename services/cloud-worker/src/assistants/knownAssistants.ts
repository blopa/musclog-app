import type { ConnectRequest } from './gateway';

const CALLBACKS = new Map([
  ['https://claude.ai/api/mcp/auth_callback', 'Claude'],
  ['https://claude.com/api/mcp/auth_callback', 'Claude'],
  ['https://chatgpt.com/connector_platform_oauth_redirect', 'ChatGPT'],
]);
const CHATGPT_CONNECTOR = /^https:\/\/chatgpt\.com\/connector\/oauth\/[\w-]+$/;
const MAX_NAME_LENGTH = 40;

export function nameOfCallback(redirectUri: string): string | null {
  const { origin, pathname } = new URL(redirectUri);
  const address = `${origin}${pathname}`;

  return CALLBACKS.get(address) ?? (CHATGPT_CONNECTOR.test(address) ? 'ChatGPT' : null);
}

export function assistantName({
  request,
  isOnThisComputer,
  clientName,
}: ConnectRequest): string | null {
  if (!isOnThisComputer) {
    return nameOfCallback(request.redirectUri);
  }

  const claimed = clientName.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim();
  return `${claimed.slice(0, MAX_NAME_LENGTH) || 'MCP'} (localhost)`;
}
