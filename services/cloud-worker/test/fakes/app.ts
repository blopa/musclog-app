import { env } from 'cloudflare:test';

import type {
  CloudAccount,
  FinishLinkResponse,
  PushedDocument,
  SyncRequest,
  SyncResponse,
} from '../../../../utils/cloud/apiContract';
import { createApp } from '../../src/app';
import type { AssistantGateway } from '../../src/assistants/gateway';
import type { Ctx } from '../../src/context';
import type { Deps } from '../../src/deps';
import { randomToken, sha256Base64Url } from '../../src/encoding';
import type { Env, IronEntitlement } from '../../src/env';
import type { SignInProvider } from '../../src/identity/provider';
import type { LogEvent } from '../../src/log';
import { runMaintenance } from '../../src/maintenance';
import { countingDb } from './countingDb';

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

export type Json = Record<string, any>;

export interface FakeProvider extends SignInProvider {
  revoked: string[];
}

export function fakeProvider(id: string, options: { revocable?: boolean } = {}): FakeProvider {
  const revoked: string[] = [];

  return {
    id,
    label: id,
    revoked,
    authorizationUrl: async ({ redirectUri, state }) =>
      `https://${id}.test/authorize?${new URLSearchParams({ redirect_uri: redirectUri, state })}`,
    verifyCallback: async (params) => ({
      subject: params.get('person') ?? 'someone',
      ...(options.revocable ? { revocationToken: `refresh-${params.get('person')}` } : {}),
    }),
    revoke: async (token) => {
      revoked.push(token);
    },
  };
}

export class FakeIron {
  readonly calls = { verifySession: 0, checkLineage: 0 };
  private readonly answers = new Map<string, IronEntitlement>();
  isDown = false;

  constructor(private readonly now: () => number) {}

  subscribe(lineageKey: string, validUntil = this.now() + 30 * DAY_MS): void {
    this.answers.set(lineageKey, { status: 'active', lineageKey, validUntil });
  }

  lapse(lineageKey: string): void {
    this.answers.set(lineageKey, { status: 'lapsed' });
  }

  verifySession = async (token: string): Promise<IronEntitlement> => {
    this.calls.verifySession += 1;
    return this.answer(token);
  };

  checkLineage = async (lineageKey: string): Promise<IronEntitlement> => {
    this.calls.checkLineage += 1;
    return this.answer(lineageKey);
  };

  private answer(lineageKey: string): IronEntitlement {
    return this.isDown
      ? { status: 'unavailable' }
      : (this.answers.get(lineageKey) ?? { status: 'lapsed' });
  }
}

const noAssistants = async (): Promise<never> => {
  throw new Error('no assistant gateway here');
};

const NO_GATEWAY: AssistantGateway = {
  serve: noAssistants,
  readRequest: noAssistants,
  approve: noAssistants,
  decline: () => '',
  revoke: async () => undefined,
};

const EXECUTION = {
  waitUntil: () => undefined,
  passThroughOnException: () => undefined,
} as unknown as ExecutionContext;

export async function destinationOf(response: Response): Promise<URL> {
  const redirected = response.headers.get('location');

  if (redirected) {
    return new URL(redirected);
  }

  const [, href = ''] = /<a class="go" href="([^"]*)"/.exec(await response.text()) ?? [];
  return new URL(href.replaceAll('&amp;', '&'));
}

export const answerOf = (back: URL, name: string): string =>
  new URLSearchParams(back.hash.slice(1)).get(name) ?? '';

export class Cloud {
  readonly iron: FakeIron;
  readonly logs: LogEvent[] = [];
  readonly google = fakeProvider('google');
  readonly apple = fakeProvider('apple', { revocable: true });
  providers: SignInProvider[] = [this.apple, this.google];
  assistantGateway: Deps['assistantGateway'] = () => NO_GATEWAY;
  private clock = Date.UTC(2026, 0, 15, 12);

  constructor(readonly env: Env) {
    this.iron = new FakeIron(() => this.clock);
  }

  readonly now = (): number => this.clock;

  advance(milliseconds: number): void {
    this.clock += milliseconds;
  }

  get deps(): Deps {
    return {
      now: this.now,
      log: (event) => this.logs.push(event),
      iron: this.iron,
      providers: this.providers,
      assistantGateway: this.assistantGateway,
    };
  }

  get ctx(): Ctx {
    return { env: this.env, deps: this.deps };
  }

  fetch(path: string, init: RequestInit = {}): Promise<Response> {
    const url = path.startsWith('https://') ? path : `${this.env.PUBLIC_ORIGIN}${path}`;
    const request = new Request(url, { redirect: 'manual', ...init });
    return createApp(() => this.deps).fetch(request, this.env, EXECUTION);
  }

  maintain(): Promise<void> {
    return runMaintenance(this.ctx);
  }

  async post(path: string, token: string, body: unknown): Promise<Response> {
    return this.fetch(path, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async startLink(ironToken: string, label = 'Pixel 10') {
    const codeVerifier = randomToken();
    const response = await this.post('/v1/link', ironToken, {
      code_challenge: await sha256Base64Url(codeVerifier),
      phone_label: label,
      consent_version: 1,
      language: 'en-US',
    });

    return { response, codeVerifier };
  }

  async openProvider(pageUrl: string, provider: string, person: string) {
    const ticket = new URL(pageUrl).searchParams.get('ticket') ?? '';
    const start = await this.fetch(`/sign-in/${provider}?${new URLSearchParams({ ticket })}`);
    const authorize = new URL(start.headers.get('location') ?? '');
    const cookie = (start.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const callback = new URL(authorize.searchParams.get('redirect_uri') ?? '');
    callback.searchParams.set('state', authorize.searchParams.get('state') ?? '');
    callback.searchParams.set('person', person);

    return { callback, cookie };
  }

  async signIn(pageUrl: string, provider: string, person: string): Promise<URL> {
    const { callback, cookie } = await this.openProvider(pageUrl, provider, person);
    return destinationOf(await this.fetch(callback.toString(), { headers: { cookie } }));
  }

  async startAdding(token: string): Promise<string> {
    const response = await this.post('/v1/sign-in-methods', token, { language: 'en' });
    return ((await response.json()) as { url: string }).url;
  }

  async codeToAdd(
    token: string,
    confirmWith: readonly [provider: string, person: string],
    add: readonly [provider: string, person: string]
  ): Promise<string> {
    const next = await this.signIn(await this.startAdding(token), ...confirmWith);
    return answerOf(await this.signIn(next.toString(), ...add), 'code');
  }

  async startSignIn(ironToken: string, label?: string) {
    const { response, codeVerifier } = await this.startLink(ironToken, label);
    const { url } = (await response.json()) as { url: string };

    return { url, codeVerifier };
  }

  async linkCode(
    person: string,
    { lineage = `lineage-${person}`, provider = 'google', label = 'Pixel 10' } = {}
  ) {
    this.iron.subscribe(lineage);
    const { url, codeVerifier } = await this.startSignIn(lineage, label);
    const back = await this.signIn(url, provider, person);

    return { code: answerOf(back, 'code'), codeVerifier };
  }

  finishLink(body: unknown): Promise<Response> {
    return this.fetch('/v1/link/finish', { method: 'POST', body: JSON.stringify(body) });
  }

  async linkPhone(
    person: string,
    { lineage = `lineage-${person}`, provider = 'google', label = 'Pixel 10' } = {}
  ): Promise<LinkedPhone> {
    this.iron.subscribe(lineage);
    const { response, codeVerifier } = await this.startLink(lineage, label);
    const { url } = (await response.json()) as { url: string };
    const back = await this.signIn(url, provider, person);
    const finished = await this.fetch('/v1/link/finish', {
      method: 'POST',
      body: JSON.stringify({
        code: answerOf(back, 'code'),
        code_verifier: codeVerifier,
      }),
    });

    if (!finished.ok) {
      throw new Error(`${back} ${await finished.text()}`);
    }

    const { device_token: token, account } = (await finished.json()) as FinishLinkResponse;
    return new LinkedPhone(this, token, account);
  }
}

export class LinkedPhone {
  private cursor = 0;

  constructor(
    private readonly cloud: Cloud,
    readonly token: string,
    readonly account: CloudAccount
  ) {}

  get id(): string {
    return this.account.phones.find(({ is_this_phone }) => is_this_phone)?.id ?? '';
  }

  request(method: string, path: string): Promise<Response> {
    return this.cloud.fetch(path, {
      method,
      headers: { authorization: `Bearer ${this.token}` },
    });
  }

  send(body: Partial<SyncRequest>): Promise<Response> {
    return this.cloud.post('/v1/sync', this.token, {
      since: this.cursor,
      time_zone: 'Europe/Amsterdam',
      known_columns: {},
      documents: [],
      ...body,
    });
  }

  async sync(
    documents: PushedDocument[] = [],
    over: Partial<SyncRequest> = {}
  ): Promise<SyncResponse> {
    const response = await this.send({ documents, ...over });

    if (!response.ok) {
      throw new Error(`${response.status} ${await response.text()}`);
    }

    const reply = (await response.json()) as SyncResponse;
    this.cursor = reply.seq;

    return reply;
  }
}

export const newCloud = (over: Partial<Env> = {}): Cloud =>
  new Cloud({ ...env, DB: countingDb(env.DB).db, ...over });

export const rowsIn = async (table: string): Promise<Json[]> =>
  (await env.DB.prepare(`SELECT * FROM ${table}`).all<Json>()).results;
