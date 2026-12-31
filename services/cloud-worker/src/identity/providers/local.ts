import type { SignInProvider } from '../provider';

export function createLocalProvider(): SignInProvider {
  return {
    id: 'local',
    label: 'a local test account',

    async authorizationUrl({ redirectUri, state }) {
      return `${redirectUri}?${new URLSearchParams({ state })}`;
    },

    async verifyCallback() {
      return { subject: 'local-person' };
    },
  };
}
