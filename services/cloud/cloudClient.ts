import {
  CLOUD_ERROR_CODES,
  type CloudAccount,
  type CloudErrorBody,
  type CloudErrorCode,
  type CloudPhone,
  type CloudStatus,
  type FinishLinkRequest,
  type FinishLinkResponse,
  type FinishSignInMethodRequest,
  type FinishSignInMethodResponse,
  type StartLinkRequest,
  type StartLinkResponse,
  type SyncRequest,
  type SyncResponse,
} from '@/utils/cloud/apiContract';
import { cloudBaseUrl } from '@/utils/cloud/cloudBaseUrl';
import { handleError } from '@/utils/handleError';
import { isRecord } from '@/utils/isRecord';

const TIMEOUT_MS = 30_000;

export type CloudFailure = CloudErrorCode | 'offline' | 'unsupported_system';

export class CloudError extends Error {
  constructor(
    readonly failure: CloudFailure,
    readonly phones: CloudPhone[] = [],
    readonly provider: string | null = null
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
  const { error } = (isRecord(body) ? body : {}) as Partial<CloudErrorBody>;
  const code = CLOUD_ERROR_CODES.find((known) => known === error?.code) ?? 'unavailable';
  return new CloudError(code, error?.phones, error?.provider ?? null);
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new CloudError('unavailable');
  }
}

async function call<T>(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  { token, body, signal }: { token?: string; body?: unknown; signal?: AbortSignal } = {}
): Promise<T> {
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

  return answer as T;
}

export const cloudClient = {
  status: (signal?: AbortSignal) => call<CloudStatus>('GET', '/v1/status', { signal }),
  startLink: (ironToken: string, body: StartLinkRequest) =>
    call<StartLinkResponse>('POST', '/v1/link', { token: ironToken, body }),
  finishLink: (body: FinishLinkRequest) =>
    call<FinishLinkResponse>('POST', '/v1/link/finish', { body }),
  account: (token: string, signal?: AbortSignal) =>
    call<CloudAccount>('GET', '/v1/account', { token, signal }),
  startSignInMethod: (token: string, language: string) =>
    call<StartLinkResponse>('POST', '/v1/sign-in-methods', { token, body: { language } }),
  finishSignInMethod: (token: string, body: FinishSignInMethodRequest) =>
    call<FinishSignInMethodResponse>('POST', '/v1/sign-in-methods/finish', { token, body }),
  removeSignInMethod: (token: string, id: string) =>
    call<{ deleted: true }>('DELETE', `/v1/sign-in-methods/${encodeURIComponent(id)}`, { token }),
  removePhone: (token: string, id: string) =>
    call<{ deleted: true }>('DELETE', `/v1/phones/${encodeURIComponent(id)}`, { token }),
  disconnectAssistant: (token: string, id: string) =>
    call<{ deleted: true }>('DELETE', `/v1/assistants/${encodeURIComponent(id)}`, { token }),
  agreeToConsent: (token: string, consentVersion: number) =>
    call<{ agreed: true }>('POST', '/v1/consent', {
      token,
      body: { consent_version: consentVersion },
    }),
  deleteAccount: (token: string) => call<{ deleted: true }>('DELETE', '/v1/account', { token }),
  sync: (token: string, body: SyncRequest, signal: AbortSignal) =>
    call<SyncResponse>('POST', '/v1/sync', { token, body, signal }),
};
