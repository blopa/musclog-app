import { LINK_REDIRECT } from '../../../../../utils/cloud/apiContract';
import { hmacBase64Url } from '../../encoding';
import { readForm } from '../../http';
import { htmlPage } from '../pages';
import { SignInError, type SignInProvider } from '../provider';

const ID = 'review';
const MIN_CODE_LENGTH = 16;
const MAX_FORM_BYTES = 1024;
const TITLE = 'Reviewer access';

interface ReviewAccess {
  accessCode: string;
  proofKey: string;
  origin: string;
}

const form = (action: string, wasWrong: boolean) =>
  htmlPage(
    'en',
    TITLE,
    [
      `<h1>${TITLE}</h1>`,
      '<p>For the people who review Musclog for a store or directory. Enter the access code you were given.</p>',
      `<form method="post" action="${action}">`,
      '<input type="password" name="code" aria-label="Access code" autocomplete="off" required autofocus>',
      wasWrong ? '<p class="note problem" role="alert">That code is not right.</p>' : '',
      '<button>Continue</button></form>',
    ].join(''),
    { status: wasWrong ? 403 : 200, submitsTo: [new URL(LINK_REDIRECT).protocol] }
  );

export function createReviewProvider({
  accessCode,
  proofKey,
  origin,
}: ReviewAccess): SignInProvider {
  if (accessCode.length < MIN_CODE_LENGTH) {
    throw new Error(`REVIEW_ACCESS_CODE needs at least ${MIN_CODE_LENGTH} characters`);
  }

  const sign = (purpose: string, text: string) =>
    hmacBase64Url(proofKey, `${ID}\n${purpose}\n${text}`);
  const proofFor = (state: string) => sign('proof', state);

  return {
    id: ID,
    label: TITLE,
    isUnlisted: true,

    async authorizationUrl({ state }) {
      return `${origin}/sign-in/${ID}/form?${new URLSearchParams({ state })}`;
    },

    async form(request) {
      const state = new URL(request.url).searchParams.get('state') ?? '';
      const action = `/sign-in/${ID}/form?${new URLSearchParams({ state })}`;

      if (request.method !== 'POST') {
        return form(action, false);
      }

      const given = (await readForm(request, MAX_FORM_BYTES)).get('code')?.trim() ?? '';

      if ((await sign('code', given)) !== (await sign('code', accessCode))) {
        return form(action, true);
      }

      const answer = new URLSearchParams({ state, proof: await proofFor(state) });

      return new Response(null, {
        status: 303,
        headers: {
          location: `${origin}/sign-in/callback/${ID}?${answer}`,
          'cache-control': 'no-store',
        },
      });
    },

    async verifyCallback(params, { state }) {
      if (params.get('proof') !== (await proofFor(state))) {
        throw new SignInError('rejected');
      }

      return { subject: 'reviewer' };
    },
  };
}
