import type { z } from 'zod';

import type {
  CloudErrorCode,
  CloudPhone,
  ConnectWindowRequest,
  FinishLinkRequest,
  FinishSignInMethodRequest,
  StartLinkRequest,
  SyncRequest,
} from '@/utils/cloud/apiContract';
import * as schemas from '@/utils/cloud/apiSchemas';
import { cloudBaseUrl } from '@/utils/cloud/cloudBaseUrl';
import { handleError } from '@/utils/handleError';

const TIMEOUT_MS = 30_000;

export type CloudFailure = CloudErrorCode | 'offline' | 'unsupported_system';

export class CloudError extends Error {
  constructor(
    readonly failure: CloudFailure,
    readonly phones: CloudPhone[] = [],
    readonly provider: string | null = null,
    readonly consentVersion: number | null = null
  ) {
    super(`cloud: ${failure}`);
    this.name = 'CloudError';
  }
}

export function asCloudError(error: unknown, context: string): CloudError {
  if (error instanceof CloudError) {
    return error;
  }

  handleError(error, context, { showSnackbar: false });
  return new CloudError('unavailable');
}

function errorFrom(body: unknown): CloudError {
  const { success, data } = schemas.errorResponse.safeParse(body);

  if (!success) {
    return new CloudError('unavailable');
  }

  const { code, phones, provider, consent_version: consentVersion } = data.error;
  return new CloudError(code, phones, provider, consentVersion);
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new CloudError('unavailable');
  }
}

async function call<Answer extends z.ZodType>(
  answers: Answer,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  { token, body, signal }: { token?: string; body?: unknown; signal?: AbortSignal } = {}
): Promise<z.infer<Answer>> {
  const baseUrl = cloudBaseUrl();

  if (!baseUrl) {
    throw new CloudError('unavailable');
  }

  let response: Response;
  let text: string;
  const request = new AbortController();
  const stop = () => request.abort();
  const timer = setTimeout(stop, TIMEOUT_MS);
  signal?.addEventListener('abort', stop);

  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: request.signal,
    });
    text = await response.text();
  } catch {
    throw new CloudError('offline');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }

  const answer = parsed(text);

  if (!response.ok) {
    throw errorFrom(answer);
  }

  const { success, data, error } = answers.safeParse(answer);

  if (!success) {
    const where = error.issues[0].path.filter((part) => typeof part === 'string').join('.');
    throw asCloudError(new Error(`unexpected answer: ${where}`), 'cloud.unexpectedAnswer');
  }

  return data;
}

export const cloudClient = {
  status: (signal?: AbortSignal) => call(schemas.cloudStatus, 'GET', '/v1/status', { signal }),
  startLink: (ironToken: string | undefined, body: StartLinkRequest) =>
    call(schemas.startLinkResponse, 'POST', '/v1/link', { token: ironToken, body }),
  finishLink: (body: FinishLinkRequest) =>
    call(schemas.finishLinkResponse, 'POST', '/v1/link/finish', { body }),
  account: (token: string, signal?: AbortSignal) =>
    call(schemas.cloudAccount, 'GET', '/v1/account', { token, signal }),
  startSignInMethod: (token: string, language: string) =>
    call(schemas.startLinkResponse, 'POST', '/v1/sign-in-methods', { token, body: { language } }),
  finishSignInMethod: (token: string, body: FinishSignInMethodRequest) =>
    call(schemas.finishSignInMethodResponse, 'POST', '/v1/sign-in-methods/finish', { token, body }),
  removeSignInMethod: (token: string, id: string) =>
    call(schemas.deletedResponse, 'DELETE', `/v1/sign-in-methods/${encodeURIComponent(id)}`, {
      token,
    }),
  removePhone: (token: string, id: string) =>
    call(schemas.deletedResponse, 'DELETE', `/v1/phones/${encodeURIComponent(id)}`, { token }),
  openConnectWindow: (token: string, body: ConnectWindowRequest) =>
    call(schemas.openedResponse, 'POST', '/v1/assistants/window', { token, body }),
  disconnectAssistant: (token: string, id: string) =>
    call(schemas.deletedResponse, 'DELETE', `/v1/assistants/${encodeURIComponent(id)}`, { token }),
  agreeToConsent: (token: string, consentVersion: number) =>
    call(schemas.agreedResponse, 'POST', '/v1/consent', {
      token,
      body: { consent_version: consentVersion },
    }),
  deleteAccount: (token: string) =>
    call(schemas.deletedResponse, 'DELETE', '/v1/account', { token }),
  sync: (token: string, body: SyncRequest, signal: AbortSignal) =>
    call(schemas.syncResponse, 'POST', '/v1/sync', { token, body, signal }),
};
