import type { AuthRequest } from '@cloudflare/workers-oauth-provider';

import type { AssistantScope } from './assistants';

export interface ConnectRequest {
  request: AuthRequest;
  clientName: string;
  redirectHost: string;
  isOnThisComputer: boolean;
}

export interface Grant {
  accountId: string;
  assistantId: string;
  scopes: readonly AssistantScope[];
}

export class ConnectRequestError extends Error {
  constructor(readonly redirectTo?: string) {
    super('connect_request_refused');
  }
}

export interface AssistantGateway {
  serve(request: Request, execution: ExecutionContext): Promise<Response>;
  readRequest(request: Request): Promise<ConnectRequest>;
  approve(request: AuthRequest, grant: Grant): Promise<string>;
  decline(request: AuthRequest): string;
  revoke(accountId: string, assistantId?: string): Promise<void>;
}
