import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { BlogPostShare } from '@/components/website/BlogPostShare';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: { network?: string }) => options?.network ?? key,
  }),
}));

jest.mock('@/components/website/useWebsiteHref', () => ({
  useWebsiteHref: () => (path: string) => path,
}));

const POST_PATH = '/en/blog/workout-history';
const POST_URL = 'https://musclog.app/en/blog/workout-history';
const TITLE = 'Workout history & progress: a guide #1';
const DESCRIPTION = 'Read your past sessions to plan the next one.';

function renderShare() {
  render(<BlogPostShare canonicalPath={POST_PATH} description={DESCRIPTION} title={TITLE} />);
}

/** The URL of the last share window a button asked `window.open` for. */
function openedUrl(spy: jest.SpyInstance): URL {
  const [url] = spy.mock.calls[spy.mock.calls.length - 1] as [string];
  return new URL(url);
}

describe('BlogPostShare', () => {
  let openSpy: jest.SpyInstance;

  beforeEach(() => {
    openSpy = jest.spyOn(window, 'open').mockImplementation(() => null);
  });

  afterEach(() => {
    openSpy.mockRestore();
  });

  async function clickAndRead(label: string): Promise<URL> {
    fireEvent.click(screen.getByRole('button', { name: label }));
    await waitFor(() => expect(openSpy).toHaveBeenCalled());
    return openedUrl(openSpy);
  }

  it.each([
    ['X', 'https://x.com/intent/post', 'text'],
    ['Bluesky', 'https://bsky.app/intent/compose', 'text'],
    ['Telegram', 'https://t.me/share/url', 'text'],
    ['Reddit', 'https://www.reddit.com/submit', 'title'],
    ['VK', 'https://vk.com/share.php', 'title'],
    ['WhatsApp', 'https://api.whatsapp.com/send', 'text'],
  ] as const)('opens %s with the post URL and title', async (label, base, titleParam) => {
    renderShare();
    const url = await clickAndRead(label);

    expect(url.origin + url.pathname).toContain(new URL(base).host);
    const params = url.searchParams;
    const carried = [...params.values()].join(' ');
    expect(carried).toContain(POST_URL);
    expect(params.get(titleParam) ?? '').toContain(TITLE);
  });

  it('opens LinkedIn with the post URL only', async () => {
    renderShare();
    const url = await clickAndRead('LinkedIn');

    expect(url.hostname).toContain('linkedin.com');
    expect(url.searchParams.get('url')).toBe(POST_URL);
    expect(url.searchParams.has('title')).toBe(false);
    expect(url.searchParams.has('summary')).toBe(false);
  });

  it('opens Pinterest with the post URL, the media and the description', async () => {
    renderShare();
    const url = await clickAndRead('Pinterest');

    expect(url.hostname).toContain('pinterest.com');
    expect(url.searchParams.get('url')).toBe(POST_URL);
    expect(url.searchParams.get('media')).toMatch(/^https:\/\/.+\.(png|jpg)$/);
    expect(url.searchParams.get('description')).toBe(DESCRIPTION);
  });

  it('draws every icon monochrome: a transparent background and a currentColor glyph', () => {
    renderShare();
    const buttons = screen.getAllByRole('button');

    expect(buttons).toHaveLength(8);
    for (const button of buttons) {
      const svg = button.querySelector('svg');
      expect(svg).not.toBeNull();
      const background = svg!.querySelector('circle, rect');
      expect(background?.getAttribute('style') ?? '').toMatch(/fill:\s*transparent/);
      const glyph = [...svg!.querySelectorAll('path')].find(
        (path) => path.getAttribute('fill') === 'currentColor'
      );
      expect(glyph).toBeDefined();
    }
  });
});
