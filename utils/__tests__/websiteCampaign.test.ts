/** @jest-environment jsdom */
import { WEBSITE_GOOGLE_PLAY_URL } from '@/components/website/storeLinks';

import { captureCampaign, getCampaign, withPlayReferrer } from '../websiteAnalytics.web';

const PLAY = 'https://play.google.com/store/apps/details?id=com.werules.logger';

describe('website campaign attribution', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('says the install came from the website without a campaign', () => {
    captureCampaign();

    expect(withPlayReferrer(PLAY)).toBe(WEBSITE_GOOGLE_PLAY_URL);
    expect(new URL(withPlayReferrer(PLAY)).searchParams.get('referrer')).toBe(
      'utm_source=musclog.app&utm_medium=website'
    );
  });

  it('remembers utm tags from the landing URL and adds them as the install referrer', () => {
    window.history.replaceState({}, '', '/?utm_source=reddit&utm_medium=post&utm_campaign=launch');
    captureCampaign();

    expect(getCampaign()).toEqual({
      utm_source: 'reddit',
      utm_medium: 'post',
      utm_campaign: 'launch',
    });
    expect(withPlayReferrer(PLAY)).toBe(
      `${PLAY}&referrer=${encodeURIComponent('utm_source=reddit&utm_medium=post&utm_campaign=launch')}`
    );
  });

  it('keeps the first touch and ignores unrelated query params', () => {
    window.history.replaceState({}, '', '/?utm_source=reddit&foo=bar');
    captureCampaign();
    window.history.replaceState({}, '', '/download?utm_source=x');
    captureCampaign();

    expect(getCampaign()).toEqual({ utm_source: 'reddit' });
  });
});
