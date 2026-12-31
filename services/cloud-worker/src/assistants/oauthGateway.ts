import {
  AuthorizationError,
  authorizationErrorRedirect,
  CimdFetchError,
  OAuthAuthorizationServer,
  OAuthResourceServer,
} from '@cloudflare/workers-oauth-provider';
import { createMcpHandler } from 'agents/mcp/server';

import { type AccountRow, Accounts } from '../accounts';
import { Allowance, MeteredDocuments } from '../allowance';
import { type Ctx, limitRate, limitRateByAddress } from '../context';
import type { Env } from '../env';
import { ApiError, errorResponse } from '../http';
import {
  ASSISTANT_SCOPES,
  type AssistantRow,
  Assistants,
  type AssistantScope,
  chosenScopes,
} from './assistants';
import { type AssistantGateway, ConnectRequestError } from './gateway';
import { createMusclogServer } from './mcpServer';

const DAY_SECONDS = 86_400;
const GRANT_LIFETIME_SECONDS = 90 * DAY_SECONDS;
const MCP_PATH = '/mcp';

interface GrantProps {
  accountId: string;
  assistantId: string;
}

interface Session {
  account: AccountRow;
  assistant: AssistantRow;
  scopes: AssistantScope[];
}

async function openSession(
  { env, deps }: Ctx,
  { accountId, assistantId }: GrantProps,
  granted: readonly string[]
): Promise<Session | null> {
  const [account, assistant] = await Promise.all([
    new Accounts({ env, deps }).find(accountId),
    new Assistants(env.DB, deps.now).find(accountId, assistantId),
  ]);
  const allowed = chosenScopes(assistant?.scopes.split(' ') ?? []);

  return account && assistant
    ? { account, assistant, scopes: allowed.filter((scope) => granted.includes(scope)) }
    : null;
}

async function serveTools(
  ctx: Ctx,
  { account, assistant, scopes }: Session,
  request: Request,
  execution: ExecutionContext
): Promise<Response> {
  const { env, deps } = ctx;

  try {
    await limitRate(ctx, `assistant:${assistant.id}`);
  } catch (error) {
    if (error instanceof ApiError) {
      return errorResponse(error);
    }

    throw error;
  }

  await new Assistants(env.DB, deps.now).noteUsed(assistant);
  const allowance = new Allowance(ctx, account);
  const person = {
    timeZone: account.time_zone,
    documents: new MeteredDocuments(ctx, account, allowance),
    now: deps.now,
    scopes,
  };
  const gate = {
    log: deps.log,
    open: async (writes: boolean) => {
      await new Accounts(ctx).requireEntitled(account);

      if (writes && !(await allowance.assistantMayWrite())) {
        throw new ApiError('cloud_full');
      }
    },
  };
  const serve = createMcpHandler(() => createMusclogServer(person, gate));

  return serve(request as Parameters<typeof serve>[0], env, execution);
}

export function createOAuthGateway(ctx: Ctx): AssistantGateway {
  const { env, deps } = ctx;
  const issuer = env.PUBLIC_ORIGIN;
  const resource = `${issuer}${MCP_PATH}`;
  const authorization = new OAuthAuthorizationServer<Env>({
    issuer,
    resources: [resource],
    defaultResource: resource,
    scopesSupported: [...ASSISTANT_SCOPES],
    clientIdMetadataDocumentEnabled: true,
    clientRegistrationEndpoint: '/oauth/register',
    accessTokenTTL: DAY_SECONDS,
    refreshTokenTTL: GRANT_LIFETIME_SECONDS,
    refreshTokenIdleTTL: GRANT_LIFETIME_SECONDS,
    onError: ({ status, internal }) => {
      deps.log({ route: 'oauth', status, code: internal.reason });
    },
  });
  const tools = new OAuthResourceServer<Env, Session>({
    resourceMetadata: {
      resource,
      authorization_servers: [issuer],
      scopes_supported: [...ASSISTANT_SCOPES],
      resource_name: 'Musclog',
    },
    validateToken: () => async (audience, token) => {
      const valid = await authorization.validateToken<GrantProps>(audience, token, env);
      const session = valid && (await openSession(ctx, valid.props, valid.scope));

      return session ? { ...valid, props: session } : null;
    },
    handler: {
      fetch: (request, _, execution) => serveTools(ctx, execution.props, request, execution),
    },
  });

  return {
    async serve(request, execution) {
      const { pathname } = new URL(request.url);

      if (
        pathname.startsWith(MCP_PATH) ||
        pathname.startsWith('/.well-known/oauth-protected-resource')
      ) {
        return tools.fetch(request, env, execution);
      }

      if (request.method === 'POST') {
        await limitRateByAddress(ctx, request);
      }

      return authorization.fetch(request, env, execution);
    },

    async readRequest(request) {
      const api = authorization.getOAuthApi(env);

      try {
        const asked = await api.parseAuthRequest(request);
        const { clientName, redirectHost, redirectIsLoopback } = await api.describeConsent(asked);

        return { request: asked, clientName, redirectHost, isOnThisComputer: redirectIsLoopback };
      } catch (error) {
        if (error instanceof AuthorizationError || error instanceof CimdFetchError) {
          throw new ConnectRequestError(
            error instanceof AuthorizationError ? error.redirectTo : undefined
          );
        }

        throw error;
      }
    },

    async approve(request, { accountId, assistantId, scopes }) {
      const { redirectTo } = await authorization.getOAuthApi(env).completeAuthorization({
        request,
        userId: accountId,
        scope: [...scopes],
        metadata: { assistantId },
        props: { accountId, assistantId } satisfies GrantProps,
      });

      return redirectTo;
    },

    decline: (request) => authorizationErrorRedirect(request, 'access_denied'),

    async revoke(accountId, assistantId) {
      const api = authorization.getOAuthApi(env);
      let cursor: string | undefined;

      do {
        const page = await api.listUserGrants(accountId, { cursor });

        for (const { id, metadata } of page.items) {
          if (assistantId === undefined || metadata?.assistantId === assistantId) {
            await api.revokeGrant(id, accountId);
          }
        }

        cursor = page.cursor;
      } while (cursor);
    },
  };
}
