import { afterEach, describe, expect, it, vi } from 'vitest';

import { type Json, rowsIn } from './fakes/app';
import {
  CHATGPT,
  CLAUDE,
  connectAssistant,
  Connecting,
  EVERYTHING,
  newCloudWithAssistants,
} from './fakes/assistants';

const MINUTE_MS = 60_000;

async function cloudOf(...people: string[]) {
  const cloud = newCloudWithAssistants();

  for (const person of people) {
    await cloud.linkPhone(person);
  }

  return cloud;
}

const locationOf = (response: Response) => response.headers.get('location') ?? '';

describe('finding out how to connect', () => {
  it('points an assistant without a token to the sign-in server', async () => {
    const cloud = newCloudWithAssistants();

    const refused = await cloud.fetch('/mcp', { method: 'POST', body: '{}' });
    const metadataUrl = /resource_metadata="([^"]+)"/.exec(
      refused.headers.get('www-authenticate') ?? ''
    )?.[1];
    const resource = (await (await cloud.fetch(metadataUrl ?? '')).json()) as Json;
    const server = (await (
      await cloud.fetch(
        `${resource.authorization_servers[0]}/.well-known/oauth-authorization-server`
      )
    ).json()) as Json;

    expect(refused.status).toBe(401);
    expect(resource).toMatchObject({
      resource: 'https://cloud.test/mcp',
      scopes_supported: EVERYTHING,
    });
    expect(server).toMatchObject({
      issuer: 'https://cloud.test',
      authorization_endpoint: 'https://cloud.test/authorize',
      token_endpoint: 'https://cloud.test/oauth/token',
      registration_endpoint: 'https://cloud.test/oauth/register',
      code_challenge_methods_supported: ['S256'],
      client_id_metadata_document_supported: true,
      authorization_response_iss_parameter_supported: true,
    });
    expect(server.token_endpoint_auth_methods_supported).toContain('none');
  });
});

describe('an assistant that describes itself on its own website', () => {
  const METADATA_URL = 'https://claude.ai/oauth/client-metadata';

  const publish = (redirectUri: string) =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      Response.json({
        client_id: METADATA_URL,
        client_name: 'Claude',
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      })
    );

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('connects without registering first', async () => {
    const cloud = await cloudOf('ana');
    const fetched = publish(CLAUDE.redirectUri);
    const connecting = Connecting.knownAs(cloud, CLAUDE, METADATA_URL);

    const assistant = await connecting.finish(
      await connecting.answer(await connecting.consentPage('ana'), ['food'])
    );

    expect(String(fetched.mock.calls[0]?.[0])).toContain(METADATA_URL);
    expect((await assistant.post('tools/list')).status).toBe(200);
  });

  it('is refused when it sends people somewhere else', async () => {
    const cloud = await cloudOf('ana');
    publish('https://claude.ai/another/callback');

    const response = await Connecting.knownAs(cloud, CLAUDE, METADATA_URL).authorize();

    expect(response.status).toBe(403);
  });

  it('is refused while its website does not answer', async () => {
    const cloud = await cloudOf('ana');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    const response = await Connecting.knownAs(cloud, CLAUDE, METADATA_URL).authorize();

    expect(response.status).toBe(403);
    expect(await response.text()).toContain('This app cannot connect');
  });
});

describe('connecting an assistant', () => {
  it.each([CLAUDE, CHATGPT])('lets $name in after sign-in and consent', async (app) => {
    const cloud = await cloudOf('ana');

    const assistant = await connectAssistant(cloud, 'ana', { app });

    expect(assistant.tokens).toMatchObject({ scope: 'food body workouts', expires_in: 86_400 });
    expect(await rowsIn('assistants')).toEqual([
      expect.objectContaining({ name: app.name, scopes: 'food body workouts' }),
    ]);
    expect(await assistant.call('get_day')).toMatchObject({ day: '2026-01-15' });
  });

  it('names the assistant while signing in and asks for each kind of data unticked', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);

    const signInPage = await (await cloud.fetch(locationOf(await connecting.authorize()))).text();
    const { page } = await connecting.consentPage('ana');
    const html = await page.text();

    expect(signInPage).toContain('To connect Claude, sign in the same way');
    expect(html).toContain('Connect Claude to Musclog');
    expect(html.match(/<input type="checkbox" name="scope" value="\w+">/g)).toHaveLength(3);
    expect(html).toContain('You go back to claude.ai.');
    expect(page.headers.get('content-security-policy')).toContain(
      "form-action 'self' https://claude.ai;"
    );
  });

  it('gives only what was ticked', async () => {
    const cloud = await cloudOf('ana');

    const assistant = await connectAssistant(cloud, 'ana', { scopes: ['workouts'] });

    expect(assistant.tokens.scope).toBe('workouts');
    expect(await assistant.toolNames()).toEqual(['get_day', 'get_summary', 'get_workouts']);
  });

  it('asks again when nothing was ticked, and then still connects', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);
    const consent = await connecting.consentPage('ana');

    const again = await connecting.answer(consent, []);
    const connected = await connecting.finish(await connecting.answer(consent, ['food']));

    expect(again.status).toBe(200);
    expect(await again.text()).toContain('Choose at least one to connect.');
    expect(connected.tokens.scope).toBe('food');
  });

  it('never gives more than the assistant asked for', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);
    const consent = await connecting.consentPage('ana', { scope: 'food' });

    const again = await connecting.answer(consent, ['body']);

    expect(await consent.page.text()).not.toContain('value="body"');
    expect(await again.text()).toContain('Choose at least one to connect.');
  });

  it('tells the assistant when the person cancels', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);

    const cancelled = await connecting.answer(
      await connecting.consentPage('ana'),
      ['food'],
      'cancel'
    );

    expect(connecting.backAtAssistant(cancelled).get('error')).toBe('access_denied');
    expect(await rowsIn('assistants')).toEqual([]);
  });

  it('shows a program on the same computer under its own name, with a warning', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, {
      name: 'Claude Code',
      redirectUri: 'http://localhost:43123/callback',
    });
    const consent = await connecting.consentPage('ana');

    await connecting.finish(await connecting.answer(consent, ['food']));

    const html = await consent.page.text();
    expect(html).toContain('Connect Claude Code (localhost) to Musclog');
    expect(html).toContain('This connects a program on this computer.');
    expect(await rowsIn('assistants')).toEqual([
      expect.objectContaining({ name: 'Claude Code (localhost)' }),
    ]);
  });
});

describe('connections that are refused', () => {
  it('stops an unknown website that calls itself Claude', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, {
      name: 'Claude',
      redirectUri: 'https://claude.ai.evil.example/callback',
    });

    const response = await connecting.authorize();

    expect(response.status).toBe(403);
    expect(locationOf(response)).toBe('');
    expect(await response.text()).toContain('This app cannot connect');
  });

  it.each([
    'https://claude.ai/share/anything',
    'https://chatgpt.com/connector/oauth/abc/next',
    'https://chatgpt.com/g/anything',
  ])('stops a known website at another address: %s', async (redirectUri) => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, { name: 'Claude', redirectUri });

    expect((await connecting.authorize()).status).toBe(403);
  });

  it('never sends anybody to an address the assistant did not register', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);

    const response = await connecting.authorize({ redirectUri: 'https://evil.example/callback' });

    expect(response.status).toBe(403);
    expect(locationOf(response)).toBe('');
  });

  it('refuses a sign-in without a hashed code challenge', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);

    const response = await connecting.authorize({ challengeMethod: 'plain' });

    expect(connecting.backAtAssistant(response).get('error')).toBe('invalid_request');
  });

  it('refuses consent from another browser', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);
    const { ticket } = await connecting.consentPage('ana');
    const stolen = { ticket, cookie: '__Host-musclog-sign-in=somebody-else' };

    const shown = await cloud.fetch(`/authorize/consent?ticket=${ticket}`);
    const answered = await connecting.answer(stolen, ['food']);

    expect(shown.status).toBe(410);
    expect(answered.status).toBe(410);
    expect(await rowsIn('assistants')).toEqual([]);
  });

  it('accepts one answer per consent page', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);
    const consent = await connecting.consentPage('ana');
    await connecting.answer(consent, ['food']);

    expect((await connecting.answer(consent, EVERYTHING)).status).toBe(410);
    expect(await rowsIn('assistants')).toEqual([expect.objectContaining({ scopes: 'food' })]);
  });

  it('lets a consent page expire', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);
    const consent = await connecting.consentPage('ana');
    cloud.advance(16 * MINUTE_MS);

    expect((await connecting.answer(consent, ['food'])).status).toBe(410);
  });

  it('opens no account for somebody who never turned Cloud on', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);

    const response = await connecting.signIn('ben');

    expect(response.status).toBe(404);
    expect(await response.text()).toContain('No Musclog Cloud account found');
    expect(await rowsIn('accounts')).toHaveLength(1);
  });

  it('says so when the subscription has ended', async () => {
    const cloud = await cloudOf('ana');
    cloud.iron.lapse('lineage-ana');
    cloud.advance(31 * 24 * 60 * MINUTE_MS);
    const connecting = await Connecting.with(cloud, CLAUDE);

    const response = await connecting.signIn('ana');

    expect(response.status).toBe(403);
    expect(await response.text()).toContain('Musclog Iron has ended');
  });

  it('exchanges a code only with the verifier it was asked with', async () => {
    const cloud = await cloudOf('ana');
    const connecting = await Connecting.with(cloud, CLAUDE);
    const back = await connecting.answer(await connecting.consentPage('ana'), ['food']);

    const response = await connecting.token({
      grant_type: 'authorization_code',
      code: connecting.backAtAssistant(back).get('code') ?? '',
      code_verifier: 'x'.repeat(43),
      redirect_uri: CLAUDE.redirectUri,
    });

    expect(response.status).toBe(400);
    expect(((await response.json()) as Json).error).toBe('invalid_grant');
  });
});

describe('the two kinds of access', () => {
  it('keeps the token of a phone out of the assistant tools and the other way round', async () => {
    const cloud = newCloudWithAssistants();
    const phone = await cloud.linkPhone('ana');
    const assistant = await connectAssistant(cloud, 'ana');

    const asAssistant = await assistant.post('tools/list', {}, phone.token);
    const asPhone = await cloud.post('/v1/sync', assistant.tokens.access_token, {});

    expect(asAssistant.status).toBe(401);
    expect(asPhone.status).toBe(401);
  });

  it('never shows one person what belongs to another', async () => {
    const cloud = await cloudOf('ana', 'ben');
    const ofAna = await connectAssistant(cloud, 'ana');
    const ofBen = await connectAssistant(cloud, 'ben');
    const { entry_id: entryId } = await ofAna.call('log_weight', { weight: 61, unit: 'kg' });

    expect((await ofAna.call('get_day')).weigh_ins).toHaveLength(1);
    expect((await ofBen.call('get_day')).weigh_ins).toEqual([]);
    expect(await ofBen.refusal('delete_entry', { entry_id: entryId })).toContain('no such entry');
  });
});
