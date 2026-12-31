import type { CloudErrorBody, CloudErrorCode } from '../../../utils/cloud/apiContract';

const STATUS: Record<CloudErrorCode, number> = {
  invalid_request: 400,
  body_too_large: 413,
  unauthorized: 401,
  subscription_required: 403,
  entitlement_unavailable: 503,
  account_exists: 409,
  sign_in_method_exists: 409,
  wrong_sign_in: 403,
  cloud_full: 503,
  device_limit: 409,
  link_expired: 410,
  busy: 429,
  not_found: 404,
  method_not_allowed: 405,
  unavailable: 503,
};

type ErrorDetails = Omit<CloudErrorBody['error'], 'code'>;

export class ApiError extends Error {
  readonly status: number;

  constructor(
    readonly code: CloudErrorCode,
    readonly details: ErrorDetails = {}
  ) {
    super(code);
    this.status = STATUS[code];
  }
}

const NO_STORE = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };

export function jsonText(text: string, status = 200): Response {
  return new Response(text, {
    status,
    headers: { 'content-type': 'application/json', ...NO_STORE },
  });
}

export const json = (body: unknown, status = 200): Response =>
  jsonText(JSON.stringify(body), status);

export function errorResponse({ code, details, status }: ApiError): Response {
  const response = json({ error: { code, ...details } } satisfies CloudErrorBody, status);

  if (details.retry_after !== undefined) {
    response.headers.set('retry-after', String(details.retry_after));
  }

  return response;
}

async function readText(request: Request, maxBytes: number): Promise<string> {
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes) {
    throw new ApiError('body_too_large');
  }

  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;

  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;

    if (size > maxBytes) {
      throw new ApiError('body_too_large');
    }

    chunks.push(chunk);
  }

  return new Blob(chunks).text();
}

export async function readBody(request: Request, maxBytes: number): Promise<unknown> {
  const text = await readText(request, maxBytes);

  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError('invalid_request');
  }
}

export const readForm = async (request: Request, maxBytes: number): Promise<URLSearchParams> =>
  new URLSearchParams(await readText(request, maxBytes));

export function bearerToken(request: Request): string {
  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];

  if (!token) {
    throw new ApiError('unauthorized');
  }

  return token;
}
