/**
 * @jest-environment jsdom
 */

import { render, waitFor } from '@testing-library/react';
import { createElement } from 'react';

import OpenLinkInWebApp from '@/app/app/open';
import { isOnboardingCompleted } from '@/utils/onboardingService';
import { OPEN_LINK_ROUTES } from '@/utils/openLink';
import { setPendingOpenLink } from '@/utils/openLinkInbox';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock('@/utils/onboardingService', () => ({ isOnboardingCompleted: jest.fn() }));
jest.mock('@/utils/openLinkInbox', () => ({ setPendingOpenLink: jest.fn() }));

function visit(hash: string) {
  window.history.replaceState(null, '', `/app/open${hash}`);
}

describe('the web app open route', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(isOnboardingCompleted).mockResolvedValue(true);
  });

  afterEach(() => visit(''));

  it('stashes the link and opens the screen that owns it', async () => {
    visit(`#meal-plan=${encodeURIComponent('{"schema":"musclog-meal-plan"}')}`);
    render(createElement(OpenLinkInWebApp));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(OPEN_LINK_ROUTES['meal-plan']));
    expect(setPendingOpenLink).toHaveBeenCalledWith({
      kind: 'meal-plan',
      payload: '{"schema":"musclog-meal-plan"}',
    });
  });

  it('sends a workout link to the workouts screen', async () => {
    visit(`#workout=${encodeURIComponent('{"a":1}')}`);
    render(createElement(OpenLinkInWebApp));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(OPEN_LINK_ROUTES.workout));
  });

  it('keeps the link out of the inbox and goes home before onboarding is done', async () => {
    jest.mocked(isOnboardingCompleted).mockResolvedValue(false);
    visit(`#workout=${encodeURIComponent('{"a":1}')}`);
    render(createElement(OpenLinkInWebApp));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/app'));
    expect(setPendingOpenLink).not.toHaveBeenCalled();
  });

  it('goes home when the address carries no usable payload', async () => {
    visit('');
    render(createElement(OpenLinkInWebApp));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/app'));
    expect(setPendingOpenLink).not.toHaveBeenCalled();
  });
});
