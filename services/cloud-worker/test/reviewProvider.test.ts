import { describe, expect, it } from 'vitest';

import { createReviewProvider } from '../src/identity/providers/review';
import type { Json } from './fakes/app';
import { answerOf, type Cloud, destinationOf, newCloud } from './fakes/app';
import { postForm } from './fakes/assistants';

const ACCESS_CODE = 'a-long-access-code-for-reviewers';

function cloudForReview(): Cloud {
  const cloud = newCloud();
  cloud.providers = [
    ...cloud.providers,
    createReviewProvider({
      accessCode: ACCESS_CODE,
      proofKey: cloud.env.IDENTITY_HMAC_KEY,
      origin: cloud.env.PUBLIC_ORIGIN,
    }),
  ];

  return cloud;
}

async function openForm(cloud: Cloud) {
  cloud.iron.subscribe('lineage-reviewer');
  const { url, codeVerifier } = await cloud.startSignIn('lineage-reviewer');
  const ticket = new URL(url).searchParams.get('ticket') ?? '';
  const start = await cloud.fetch(`/sign-in/review?ticket=${ticket}`);

  return {
    signInUrl: url,
    formUrl: start.headers.get('location') ?? '',
    cookie: (start.headers.get('set-cookie') ?? '').split(';')[0] ?? '',
    codeVerifier,
  };
}

const enter = (cloud: Cloud, formUrl: string, code: string) =>
  postForm(cloud, formUrl, [['code', code]]);

describe('reviewer access', () => {
  it('links a phone with the access code', async () => {
    const cloud = cloudForReview();
    const { formUrl, cookie, codeVerifier } = await openForm(cloud);

    const page = await (await cloud.fetch(formUrl)).text();
    const accepted = await enter(cloud, formUrl, ACCESS_CODE);
    const back = await cloud.fetch(accepted.headers.get('location') ?? '', { headers: { cookie } });
    const code = answerOf(await destinationOf(back), 'code');
    const finished = await cloud.finishLink({ code, code_verifier: codeVerifier });

    expect(page).toContain('Enter the access code you were given');
    expect(accepted.status).toBe(303);
    expect(((await finished.json()) as Json).account.sign_in_methods).toEqual([
      { id: 'review', removable: false },
    ]);
  });

  it('is only offered on the sign-in page, never in the app', async () => {
    const cloud = cloudForReview();
    const { signInUrl } = await openForm(cloud);

    const page = await (await cloud.fetch(signInUrl)).text();
    const status = (await (await cloud.fetch('/v1/status')).json()) as Json;

    expect(page).toMatch(/<a class="go quiet" href="\/sign-in\/review\?[^"]+">Reviewer access/);
    expect(status.providers.map(({ id }: Json) => id)).toEqual(['apple', 'google']);
  });

  it.each(['', 'wrong', `${ACCESS_CODE}x`])('refuses the code "%s"', async (code) => {
    const cloud = cloudForReview();
    const { formUrl } = await openForm(cloud);

    const response = await enter(cloud, formUrl, code);

    expect(response.status).toBe(403);
    expect(response.headers.get('location')).toBeNull();
    expect(await response.text()).toContain('That code is not right.');
  });

  it.each(['', '&proof=', '&proof=guessed'])('refuses a callback with "%s"', async (proof) => {
    const cloud = cloudForReview();
    const { formUrl, cookie } = await openForm(cloud);
    const state = new URL(formUrl).searchParams.get('state');

    const back = await cloud.fetch(`/sign-in/callback/review?state=${state}${proof}`, {
      headers: { cookie },
    });

    expect((await destinationOf(back)).toString()).toBe(
      'https://musclog.app/cloud-link#error=rejected'
    );
  });

  it('does not accept the proof of one sign-in for another', async () => {
    const cloud = cloudForReview();
    const first = await openForm(cloud);
    const second = await openForm(cloud);
    const accepted = await enter(cloud, first.formUrl, ACCESS_CODE);
    const callback = new URL(accepted.headers.get('location') ?? '');
    callback.searchParams.set('state', new URL(second.formUrl).searchParams.get('state') ?? '');

    const back = await cloud.fetch(callback.toString(), { headers: { cookie: second.cookie } });

    expect((await destinationOf(back)).toString()).toBe(
      'https://musclog.app/cloud-link#error=rejected'
    );
  });

  it('refuses to start with a short access code', () => {
    expect(() =>
      createReviewProvider({ accessCode: 'short', proofKey: 'key', origin: 'https://cloud.test' })
    ).toThrow('at least 16');
  });

  it('gives no form for a provider without one', async () => {
    expect((await newCloud().fetch('/sign-in/google/form')).status).toBe(404);
  });
});
