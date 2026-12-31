import {
  type CloudAccount,
  type CloudStatus,
  type FinishLinkRequest,
  type FinishLinkResponse,
  type FinishSignInMethodResponse,
  MAX_SYNC_BODY_BYTES,
  RETENTION_DAYS,
  type StartLinkRequest,
  type StartLinkResponse,
} from '../../../utils/cloud/apiContract';
import { type AccountRow, Accounts } from './accounts';
import { type Ctx, limitRate, limitRateByAddress } from './context';
import { Assistants } from './assistants/assistants';
import { revokeQuietly } from './assistants/revokeQuietly';
import type { MakeDeps } from './deps';
import { sha256Base64Url } from './encoding';
import type { Env } from './env';
import { ApiError, bearerToken, errorResponse, json, jsonText, readBody, readForm } from './http';
import { answerConsent, showConsent, startConnecting } from './identity/consent';
import { answerDeletion, showDeletion, startDeleting } from './identity/deletion';
import {
  beginAddingSignIn,
  beginLink,
  finishAtProvider,
  goToProvider,
  showSignIn,
} from './identity/signIn';
import { readCode, useUpCode } from './identity/signInCode';
import { logUnexpected } from './log';
import { type PhoneRow, Phones } from './phones';
import { sync } from './sync';
import { readSyncRequest } from './syncRequest';

const DAY_MS = 86_400_000;
const MAX_LINK_BODY_BYTES = 4 * 1024;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const UUID = /^[0-9a-f-]{36}$/;
const LANGUAGE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const MAX_LABEL_LENGTH = 60;

interface Call {
  ctx: Ctx;
  request: Request;
  url: URL;
  param: string;
  execution: ExecutionContext;
}

interface SignedInPhone {
  account: AccountRow;
  phone: PhoneRow;
}

interface Route {
  method?: string;
  path: RegExp;
  name: string;
  handle: (call: Call) => Promise<Response>;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const matches = (value: unknown, pattern: RegExp): value is string =>
  typeof value === 'string' && pattern.test(value);

function readStartLink(body: unknown): StartLinkRequest {
  if (
    !isObject(body) ||
    !matches(body.code_challenge, TOKEN) ||
    !matches(body.language, LANGUAGE) ||
    typeof body.phone_label !== 'string' ||
    body.phone_label.trim() === '' ||
    !Number.isSafeInteger(body.consent_version)
  ) {
    throw new ApiError('invalid_request');
  }

  return {
    code_challenge: body.code_challenge,
    language: body.language,
    phone_label: body.phone_label.trim().slice(0, MAX_LABEL_LENGTH),
    consent_version: body.consent_version as number,
  };
}

function readFinishLink(body: unknown): FinishLinkRequest {
  if (
    !isObject(body) ||
    !matches(body.code, TOKEN) ||
    !matches(body.code_verifier, TOKEN) ||
    !(body.replace_phone_id === undefined || matches(body.replace_phone_id, UUID))
  ) {
    throw new ApiError('invalid_request');
  }

  return {
    code: body.code,
    code_verifier: body.code_verifier,
    replace_phone_id: body.replace_phone_id,
  };
}

const phonesOf = ({ env, deps }: Ctx) => new Phones(env.DB, deps.now);
const assistantsOf = ({ env, deps }: Ctx) => new Assistants(env.DB, deps.now);

async function signedInPhone({ ctx, request }: Call): Promise<SignedInPhone> {
  const signedIn = await phonesOf(ctx).authenticate(bearerToken(request));
  await limitRate(ctx, `phone:${signedIn.phone.id}`);

  return signedIn;
}

async function describeAccount(
  ctx: Ctx,
  account: AccountRow,
  phoneId: string
): Promise<CloudAccount> {
  return {
    sign_in_methods: await new Accounts(ctx).signInMethods(account.id),
    phones: await phonesOf(ctx).list(account.id, phoneId),
    assistants: await assistantsOf(ctx).list(account.id),
    subscription: account.lapsed_at === null ? 'active' : 'lapsed',
    deleted_on: account.lapsed_at === null ? null : account.lapsed_at + RETENTION_DAYS * DAY_MS,
  };
}

async function finishLink({ ctx, request }: Call): Promise<Response> {
  await limitRateByAddress(ctx, request);
  const {
    code,
    code_verifier: verifier,
    replace_phone_id: replaceId,
  } = readFinishLink(await readBody(request, MAX_LINK_BODY_BYTES));
  const { purpose, signedIn } = await readCode(ctx, 'link', code);

  if (purpose.codeChallenge !== (await sha256Base64Url(verifier))) {
    throw new ApiError('link_expired');
  }

  const account = await new Accounts(ctx).openWith(signedIn, purpose);
  const phones = phonesOf(ctx);
  await phones.requireRoom(account.id, replaceId);
  await useUpCode(ctx, code);
  const { id, token } = await phones.link(account.id, {
    label: purpose.phoneLabel,
    consentVersion: purpose.consentVersion,
    replaceId,
  });

  return json({
    device_token: token,
    account: await describeAccount(ctx, account, id),
  } satisfies FinishLinkResponse);
}

async function finishAddingSignIn(call: Call): Promise<Response> {
  const { ctx, request } = call;
  const { account } = await signedInPhone(call);
  const body = await readBody(request, MAX_LINK_BODY_BYTES);

  if (!isObject(body) || !matches(body.code, TOKEN)) {
    throw new ApiError('invalid_request');
  }

  const { purpose, signedIn } = await readCode(ctx, 'add', body.code);

  if (purpose.accountId !== account.id) {
    throw new ApiError('link_expired');
  }

  await useUpCode(ctx, body.code);
  await new Accounts(ctx).addSignIn(account.id, signedIn);

  return json({ added: signedIn.provider } satisfies FinishSignInMethodResponse);
}

async function syncPhone(call: Call): Promise<Response> {
  const { ctx, request } = call;
  const { account, phone } = await signedInPhone(call);
  const accounts = new Accounts(ctx);
  await accounts.requireEntitled(account);
  const body = readSyncRequest(await readBody(request, MAX_SYNC_BODY_BYTES));
  await phonesOf(ctx).noteSeen(phone);
  await accounts.useTimeZone(account, body.time_zone);

  return jsonText(
    await sync(ctx, { account, phone }, body, await assistantsOf(ctx).areInUse(account.id))
  );
}

const ROUTES: Route[] = [
  {
    method: 'GET',
    path: /^\/v1\/status$/,
    name: 'status',
    handle: async ({ ctx, request }) => {
      await limitRateByAddress(ctx, request);

      return json({
        accepting: await new Accounts(ctx).hasRoom(),
        providers: ctx.deps.providers
          .filter(({ isUnlisted }) => !isUnlisted)
          .map(({ id, label }) => ({ id, label })),
      } satisfies CloudStatus);
    },
  },
  {
    method: 'POST',
    path: /^\/v1\/link$/,
    name: 'link',
    handle: async ({ ctx, request }) => {
      await limitRateByAddress(ctx, request);
      const link = readStartLink(await readBody(request, MAX_LINK_BODY_BYTES));

      return json({
        url: await beginLink(ctx, bearerToken(request), link),
      } satisfies StartLinkResponse);
    },
  },
  { method: 'POST', path: /^\/v1\/link\/finish$/, name: 'link/finish', handle: finishLink },
  {
    method: 'POST',
    path: /^\/v1\/sign-in-methods$/,
    name: 'sign-in-methods',
    handle: async (call) => {
      const { account } = await signedInPhone(call);
      const body = await readBody(call.request, MAX_LINK_BODY_BYTES);
      const language = isObject(body) && matches(body.language, LANGUAGE) ? body.language : 'en';

      return json({
        url: await beginAddingSignIn(call.ctx, account.id, language),
      } satisfies StartLinkResponse);
    },
  },
  {
    method: 'POST',
    path: /^\/v1\/sign-in-methods\/finish$/,
    name: 'sign-in-methods/finish',
    handle: finishAddingSignIn,
  },
  {
    method: 'GET',
    path: /^\/v1\/account$/,
    name: 'account',
    handle: async (call) => {
      const { account, phone } = await signedInPhone(call);
      return json(await describeAccount(call.ctx, account, phone.id));
    },
  },
  {
    method: 'DELETE',
    path: /^\/v1\/account$/,
    name: 'account/delete',
    handle: async (call) => {
      const { account } = await signedInPhone(call);
      await new Accounts(call.ctx).delete(account.id);

      return json({ deleted: true });
    },
  },
  {
    method: 'DELETE',
    path: /^\/v1\/phones\/([0-9a-f-]{36})$/,
    name: 'phones/delete',
    handle: async (call) => {
      const { account } = await signedInPhone(call);
      await phonesOf(call.ctx).unlink(account.id, call.param);

      return json({ deleted: true });
    },
  },
  {
    method: 'DELETE',
    path: /^\/v1\/assistants\/([0-9a-f-]{36})$/,
    name: 'assistants/delete',
    handle: async (call) => {
      const { ctx, param } = call;
      const { account } = await signedInPhone(call);
      await assistantsOf(ctx).disconnect(account.id, param);
      await revokeQuietly(ctx, account.id, param);

      return json({ deleted: true });
    },
  },
  { method: 'POST', path: /^\/v1\/sync$/, name: 'sync', handle: syncPhone },
  {
    method: 'GET',
    path: /^\/sign-in$/,
    name: 'sign-in',
    handle: ({ ctx, url }) => showSignIn(ctx, url),
  },
  {
    method: 'GET',
    path: /^\/sign-in\/([a-z]{2,16})$/,
    name: 'sign-in/start',
    handle: async ({ ctx, request, url, param }) => {
      await limitRateByAddress(ctx, request);
      return goToProvider(ctx, url, param);
    },
  },
  {
    method: 'GET',
    path: /^\/sign-in\/callback\/([a-z]{2,16})$/,
    name: 'sign-in/callback',
    handle: ({ ctx, request, url, param }) => finishAtProvider(ctx, request, url, param),
  },
  {
    path: /^\/sign-in\/([a-z]{2,16})\/form$/,
    name: 'sign-in/form',
    handle: async ({ ctx, request, param }) => {
      await limitRateByAddress(ctx, request);
      const form = ctx.deps.providers.find(({ id }) => id === param)?.form;

      if (!form) {
        throw new ApiError('not_found');
      }

      return form(request);
    },
  },
  {
    method: 'GET',
    path: /^\/authorize$/,
    name: 'authorize',
    handle: async ({ ctx, request }) => {
      await limitRateByAddress(ctx, request);
      return startConnecting(ctx, request);
    },
  },
  {
    method: 'GET',
    path: /^\/authorize\/consent$/,
    name: 'authorize/consent',
    handle: ({ ctx, request, url }) => showConsent(ctx, request, url),
  },
  {
    method: 'POST',
    path: /^\/authorize\/consent$/,
    name: 'authorize/answer',
    handle: async ({ ctx, request }) =>
      answerConsent(ctx, request, await readForm(request, MAX_LINK_BODY_BYTES)),
  },
  {
    method: 'GET',
    path: /^\/delete-account$/,
    name: 'delete-account',
    handle: async ({ ctx, request }) => {
      await limitRateByAddress(ctx, request);
      return startDeleting(ctx, request);
    },
  },
  {
    method: 'GET',
    path: /^\/delete-account\/confirm$/,
    name: 'delete-account/confirm',
    handle: ({ ctx, request, url }) => showDeletion(ctx, request, url),
  },
  {
    method: 'POST',
    path: /^\/delete-account\/confirm$/,
    name: 'delete-account/answer',
    handle: async ({ ctx, request }) =>
      answerDeletion(ctx, request, await readForm(request, MAX_LINK_BODY_BYTES)),
  },
  {
    path: /^\/(?:oauth\/(?:token|register)|\.well-known\/oauth-[a-z-]+(?:\/mcp)?)$/,
    name: 'oauth',
    handle: ({ ctx, request, execution }) =>
      ctx.deps.assistantGateway(ctx).serve(request, execution),
  },
  {
    path: /^\/mcp$/,
    name: 'mcp',
    handle: ({ ctx, request, execution }) =>
      ctx.deps.assistantGateway(ctx).serve(request, execution),
  },
];

async function dispatch(
  ctx: Ctx,
  request: Request,
  execution: ExecutionContext
): Promise<{ route: string; response: Response }> {
  const url = new URL(request.url);
  const atPath = ROUTES.filter(({ path }) => path.test(url.pathname));
  const route = atPath.find(({ method }) => method === undefined || method === request.method);

  if (!route) {
    throw new ApiError(atPath.length > 0 ? 'method_not_allowed' : 'not_found');
  }

  const param = route.path.exec(url.pathname)?.[1] ?? '';

  try {
    return {
      route: route.name,
      response: await route.handle({ ctx, request, url, param, execution }),
    };
  } catch (error) {
    if (error instanceof ApiError) {
      ctx.deps.log({ route: route.name, status: error.status, code: error.code });
      return { route: route.name, response: errorResponse(error) };
    }

    logUnexpected(ctx.deps.log, route.name, error);
    return { route: route.name, response: errorResponse(new ApiError('unavailable')) };
  }
}

export function createApp(makeDeps: MakeDeps) {
  return {
    async fetch(request: Request, env: Env, execution: ExecutionContext): Promise<Response> {
      const ctx = { env, deps: makeDeps(env) };

      try {
        const { route, response } = await dispatch(ctx, request, execution);

        if (response.ok) {
          ctx.deps.log({ route, status: response.status });
        }

        return response;
      } catch (error) {
        if (error instanceof ApiError) {
          return errorResponse(error);
        }

        throw error;
      }
    },
  };
}
