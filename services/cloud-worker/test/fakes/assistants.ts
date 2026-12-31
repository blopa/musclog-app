import type { AssistantScope } from '../../src/assistants/assistants';
import { createOAuthGateway } from '../../src/assistants/oauthGateway';
import { randomToken, sha256Base64Url } from '../../src/encoding';
import type { Env } from '../../src/env';
import { type Cloud, type Json, newCloud } from './app';

export interface AssistantApp {
  name: string;
  redirectUri: string;
}

export const CLAUDE: AssistantApp = {
  name: 'Claude',
  redirectUri: 'https://claude.ai/api/mcp/auth_callback',
};
export const CHATGPT: AssistantApp = {
  name: 'ChatGPT',
  redirectUri: 'https://chatgpt.com/connector/oauth/abc123',
};
export const EVERYTHING: AssistantScope[] = ['food', 'body', 'workouts'];

export function newCloudWithAssistants(over: Partial<Env> = {}): Cloud {
  const cloud = newCloud(over);
  cloud.assistantGateway = createOAuthGateway;

  return cloud;
}

export const postForm = (
  cloud: Cloud,
  path: string,
  fields: [string, string][],
  headers: Record<string, string> = {}
): Promise<Response> =>
  cloud.fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
    body: new URLSearchParams(fields).toString(),
  });

const cookieOf = (response: Response) =>
  (response.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
const locationOf = (response: Response) => response.headers.get('location') ?? '';

export async function register(
  cloud: Cloud,
  { name, redirectUri }: AssistantApp
): Promise<Response> {
  return cloud.fetch('/oauth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: name,
      redirect_uris: [redirectUri],
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    }),
  });
}

export interface AuthorizeOptions {
  scope?: string;
  challengeMethod?: string;
  redirectUri?: string;
}

export class Connecting {
  readonly codeVerifier = randomToken();
  private readonly state = randomToken();

  private constructor(
    private readonly cloud: Cloud,
    readonly app: AssistantApp,
    readonly clientId: string
  ) {}

  static async with(cloud: Cloud, app: AssistantApp): Promise<Connecting> {
    const { client_id: clientId } = (await (await register(cloud, app)).json()) as Json;
    return new Connecting(cloud, app, clientId);
  }

  static knownAs(cloud: Cloud, app: AssistantApp, metadataUrl: string): Connecting {
    return new Connecting(cloud, app, metadataUrl);
  }

  async authorize({
    scope = EVERYTHING.join(' '),
    challengeMethod = 'S256',
    redirectUri = this.app.redirectUri,
  }: AuthorizeOptions = {}): Promise<Response> {
    const query = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId,
      redirect_uri: redirectUri,
      scope,
      state: this.state,
      code_challenge: await sha256Base64Url(this.codeVerifier),
      code_challenge_method: challengeMethod,
      resource: `${this.cloud.env.PUBLIC_ORIGIN}/mcp`,
    });

    return this.cloud.fetch(`/authorize?${query}`, { headers: { 'accept-language': 'en' } });
  }

  async signIn(person: string, options?: AuthorizeOptions): Promise<Response> {
    const page = locationOf(await this.authorize(options));
    const { callback, cookie } = await this.cloud.openProvider(page, 'google', person);

    return this.cloud.fetch(callback.toString(), { headers: { cookie } });
  }

  async consentPage(person: string, options?: AuthorizeOptions) {
    const signedIn = await this.signIn(person, options);
    const cookie = cookieOf(signedIn);
    const page = await this.cloud.fetch(locationOf(signedIn), { headers: { cookie } });
    const ticket = new URL(locationOf(signedIn)).searchParams.get('ticket') ?? '';

    return { page, ticket, cookie };
  }

  answer(
    { ticket, cookie }: { ticket: string; cookie: string },
    scopes: string[],
    answer = 'connect'
  ): Promise<Response> {
    return postForm(
      this.cloud,
      '/authorize/consent',
      [
        ['ticket', ticket],
        ...scopes.map((scope): [string, string] => ['scope', scope]),
        ['answer', answer],
      ],
      { cookie }
    );
  }

  backAtAssistant(response: Response): URLSearchParams {
    const url = new URL(locationOf(response));

    if (!url.toString().startsWith(this.app.redirectUri)) {
      throw new Error(`went to ${url.origin}${url.pathname}`);
    }

    if (url.searchParams.get('state') !== this.state) {
      throw new Error('another state came back');
    }

    return url.searchParams;
  }

  token(fields: Record<string, string>): Promise<Response> {
    return postForm(
      this.cloud,
      '/oauth/token',
      Object.entries({ client_id: this.clientId, ...fields })
    );
  }

  async finish(response: Response): Promise<ConnectedAssistant> {
    const exchanged = await this.token({
      grant_type: 'authorization_code',
      code: this.backAtAssistant(response).get('code') ?? '',
      code_verifier: this.codeVerifier,
      redirect_uri: this.app.redirectUri,
    });

    if (!exchanged.ok) {
      throw new Error(await exchanged.text());
    }

    return new ConnectedAssistant(this.cloud, this, (await exchanged.json()) as Json);
  }
}

export class ConnectedAssistant {
  constructor(
    private readonly cloud: Cloud,
    readonly connecting: Connecting,
    readonly tokens: Json
  ) {}

  post(method: string, params: unknown = {}, token = this.tokens.access_token): Promise<Response> {
    return this.cloud.fetch('/mcp', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
  }

  async rpc(method: string, params?: unknown): Promise<Json> {
    const response = await this.post(method, params);
    const text = await response.text();

    if (!response.ok) {
      throw new Error(`${response.status} ${text}`);
    }

    const data = response.headers.get('content-type')?.includes('text/event-stream')
      ? text
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice('data:'.length))
          .join('')
      : text;

    return JSON.parse(data) as Json;
  }

  async toolNames(): Promise<string[]> {
    const { result } = await this.rpc('tools/list');
    return result.tools.map(({ name }: Json) => name).sort();
  }

  async call(name: string, args: unknown = {}): Promise<any> {
    const reply = await this.rpc('tools/call', { name, arguments: args });

    if (!reply.result || reply.result.isError) {
      throw new Error(JSON.stringify(reply));
    }

    return JSON.parse(reply.result.content[0].text);
  }

  async refusal(name: string, args: unknown = {}): Promise<string> {
    const { error, result } = await this.rpc('tools/call', { name, arguments: args });

    if (!error && !result?.isError) {
      throw new Error(`${name} was allowed: ${JSON.stringify(result)}`);
    }

    return error?.message ?? result.content[0].text;
  }
}

export async function connectAssistant(
  cloud: Cloud,
  person: string,
  { app = CLAUDE, scopes = EVERYTHING }: { app?: AssistantApp; scopes?: AssistantScope[] } = {}
): Promise<ConnectedAssistant> {
  const connecting = await Connecting.with(cloud, app);
  const consent = await connecting.consentPage(person);

  return connecting.finish(await connecting.answer(consent, scopes));
}
