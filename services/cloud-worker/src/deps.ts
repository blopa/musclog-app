import type { AssistantGateway } from './assistants/gateway';
import { createOAuthGateway } from './assistants/oauthGateway';
import type { Ctx } from './context';
import type { Env, IronEntitlements } from './env';
import type { SignInProvider } from './identity/provider';
import { createAppleProvider } from './identity/providers/apple';
import { createGoogleProvider } from './identity/providers/google';
import { createLocalProvider } from './identity/providers/local';
import { createReviewProvider } from './identity/providers/review';
import { consoleLog, type Log } from './log';

export interface Deps {
  now: () => number;
  log: Log;
  iron: IronEntitlements;
  providers: readonly SignInProvider[];
  assistantGateway: (ctx: Ctx) => AssistantGateway;
}

export type MakeDeps = (env: Env) => Deps;

const HOUR_MS = 3_600_000;

const localIron: IronEntitlements = {
  verifySession: async (token) => ({
    status: 'active',
    lineageKey: `local-${token}`,
    validUntil: Date.now() + 24 * HOUR_MS,
  }),
  checkLineage: async (lineageKey) => ({
    status: 'active',
    lineageKey,
    validUntil: Date.now() + 24 * HOUR_MS,
  }),
};

const unboundIron: IronEntitlements = {
  verifySession: async () => ({ status: 'unavailable' }),
  checkLineage: async () => ({ status: 'unavailable' }),
};

function configuredProviders(env: Env): SignInProvider[] {
  const http = { fetcher: (url: string, init: RequestInit) => fetch(url, init), now: Date.now };
  const providers: SignInProvider[] = [];

  if (env.APPLE_SERVICES_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY) {
    providers.push(
      createAppleProvider({
        servicesId: env.APPLE_SERVICES_ID,
        teamId: env.APPLE_TEAM_ID,
        keyId: env.APPLE_KEY_ID,
        privateKey: env.APPLE_PRIVATE_KEY,
        ...http,
      })
    );
  }

  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    providers.push(
      createGoogleProvider({
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        ...http,
      })
    );
  }

  if (env.REVIEW_ACCESS_CODE) {
    providers.push(
      createReviewProvider({
        accessCode: env.REVIEW_ACCESS_CODE,
        proofKey: env.IDENTITY_HMAC_KEY,
        origin: env.PUBLIC_ORIGIN,
      })
    );
  }

  return env.WORKER_ENV === 'local' ? [...providers, createLocalProvider()] : providers;
}

export const defaultDeps: MakeDeps = (env) => ({
  now: Date.now,
  log: consoleLog,
  iron: env.IRON ?? (env.WORKER_ENV === 'local' ? localIron : unboundIron),
  providers: configuredProviders(env),
  assistantGateway: createOAuthGateway,
});
