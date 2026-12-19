import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const {
  fetchPublishedManifest,
  FINGERPRINT_VERSION,
  fingerprint,
  MANIFEST_FILE,
  nextManifest,
  stampSitemap,
  withLastmod,
} = require('../stamp-sitemap-lastmod') as {
  fetchPublishedManifest: (options?: {
    fetchImpl?: (url: string, init?: unknown) => Promise<unknown>;
    attempts?: number;
  }) => Promise<unknown>;
  FINGERPRINT_VERSION: number;
  fingerprint: (html: string) => string;
  MANIFEST_FILE: string;
  nextManifest: (
    previous: unknown,
    fingerprints: Record<string, string>,
    today: string
  ) => {
    version: number;
    pages: Record<string, { hash: string; lastmod?: string }>;
  };
  stampSitemap: (
    distDir: string,
    previous: unknown,
    today: string
  ) => { pages: Record<string, { hash: string; lastmod?: string }> };
  withLastmod: (
    xml: string,
    manifest: { pages: Record<string, { hash: string; lastmod?: string }> }
  ) => string;
};

function page({
  main = '<p>Track your lifts</p>',
  header = '<header>Menu</header>',
  footer = '<footer>Legal</footer>',
  title = 'Musclog',
  description = 'A lifting log',
}: {
  main?: string;
  header?: string;
  footer?: string;
  title?: string;
  description?: string;
} = {}): string {
  return `<!DOCTYPE html><html><head><title>${title}</title><meta name="description" content="${description}"></head><body>${header}<main>${main}</main>${footer}</body></html>`;
}

const SITEMAP_XML = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://musclog.app/en</loc>
  </url>
  <url>
    <loc>https://musclog.app/en/tools/x</loc>
  </url>
</urlset>
`;

describe('stamp-sitemap-lastmod fingerprint', () => {
  it('ignores the shared header and footer', () => {
    expect(fingerprint(page({ header: '<header>A</header>' }))).toBe(
      fingerprint(page({ header: '<header>B</header>', footer: '<footer>C</footer>' }))
    );
  });

  it('ignores scripts, styles and svg inside main, and HTML comments', () => {
    const plain = page({ main: '<h1>Hello</h1>' });
    const decorated = page({
      main: '<script>var a = 1;</script><style>h1 { color: red }</style><svg><path d="M0 0"/></svg><!-- note --><h1>Hello</h1>',
    });

    expect(fingerprint(decorated)).toBe(fingerprint(plain));
  });

  it('ignores attribute values such as hashed asset URLs', () => {
    expect(fingerprint(page({ main: '<img src="/a-1f2e.webp"><h1>Hi</h1>' }))).toBe(
      fingerprint(page({ main: '<img src="/a-9z8y.webp"><h1>Hi</h1>' }))
    );
  });

  it('changes when the main text changes', () => {
    expect(fingerprint(page({ main: '<h1>Hello</h1>' }))).not.toBe(
      fingerprint(page({ main: '<h1>Goodbye</h1>' }))
    );
  });

  it('changes when the title changes', () => {
    expect(fingerprint(page({ title: 'Musclog' }))).not.toBe(
      fingerprint(page({ title: 'Musclog Iron' }))
    );
  });

  it('changes when the meta description changes', () => {
    expect(fingerprint(page({ description: 'A lifting log' }))).not.toBe(
      fingerprint(page({ description: 'A training log' }))
    );
  });
});

describe('stamp-sitemap-lastmod FINGERPRINT_VERSION', () => {
  it('must be raised whenever the same page would get another fingerprint', () => {
    const html =
      '<title>T</title><meta name="description" content="D"/><main><h1>H</h1><p>a<!-- -->b <b>c</b></p><svg>x</svg></main>';

    expect([FINGERPRINT_VERSION, fingerprint(html)]).toEqual([1, '28eaad46f26d4d96']);
  });
});

describe('stamp-sitemap-lastmod nextManifest', () => {
  const today = '2026-12-19';

  it('gives entries a hash and no lastmod when nothing was published', () => {
    const manifest = nextManifest(null, { '/en': 'aaa' }, today);

    expect(manifest).toEqual({ version: FINGERPRINT_VERSION, pages: { '/en': { hash: 'aaa' } } });
  });

  it('gives no lastmod when the published version differs', () => {
    const previous = {
      version: FINGERPRINT_VERSION + 1,
      pages: { '/en': { hash: 'aaa', lastmod: '2026-01-01' } },
    };

    expect(nextManifest(previous, { '/en': 'aaa' }, today).pages['/en']).toEqual({ hash: 'aaa' });
  });

  it('keeps the lastmod of an unchanged page', () => {
    const previous = {
      version: FINGERPRINT_VERSION,
      pages: { '/en': { hash: 'aaa', lastmod: '2026-01-01' } },
    };

    expect(nextManifest(previous, { '/en': 'aaa' }, today).pages['/en']).toEqual({
      hash: 'aaa',
      lastmod: '2026-01-01',
    });
  });

  it('keeps a page without lastmod unchanged and without one', () => {
    const previous = { version: FINGERPRINT_VERSION, pages: { '/en': { hash: 'aaa' } } };

    expect(nextManifest(previous, { '/en': 'aaa' }, today).pages['/en']).toEqual({ hash: 'aaa' });
  });

  it('gives today to a page whose hash changed', () => {
    const previous = {
      version: FINGERPRINT_VERSION,
      pages: { '/en': { hash: 'aaa', lastmod: '2026-01-01' } },
    };

    expect(nextManifest(previous, { '/en': 'bbb' }, today).pages['/en']).toEqual({
      hash: 'bbb',
      lastmod: today,
    });
  });

  it('gives today to a page missing from the published manifest', () => {
    const previous = {
      version: FINGERPRINT_VERSION,
      pages: { '/en': { hash: 'aaa', lastmod: '2026-01-01' } },
    };

    expect(nextManifest(previous, { '/en': 'aaa', '/es': 'ccc' }, today).pages['/es']).toEqual({
      hash: 'ccc',
      lastmod: today,
    });
  });
});

describe('stamp-sitemap-lastmod withLastmod', () => {
  const manifest = {
    pages: {
      '/en': { hash: 'aaa', lastmod: '2026-12-19' },
      '/en/tools/x': { hash: 'bbb' },
    },
  };

  it('adds lastmod after loc only for paths that have one', () => {
    const xml = withLastmod(SITEMAP_XML, manifest);

    expect(xml).toContain('<loc>https://musclog.app/en</loc>\n    <lastmod>2026-12-19</lastmod>');
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
  });

  it('leaves the rest of the XML unchanged', () => {
    const xml = withLastmod(SITEMAP_XML, manifest);

    expect(xml.replace(/\n {4}<lastmod>2026-12-19<\/lastmod>/, '')).toBe(SITEMAP_XML);
  });
});

describe('stamp-sitemap-lastmod stampSitemap', () => {
  let distDir: string;

  beforeEach(async () => {
    distDir = await mkdtemp(path.join(tmpdir(), 'musclog-sitemap-lastmod-'));
  });

  afterEach(async () => {
    await rm(distDir, { force: true, recursive: true });
  });

  it('writes lastmod into sitemap.xml and the manifest for built pages', async () => {
    await writeFile(path.join(distDir, 'sitemap.xml'), SITEMAP_XML);
    await writeFile(path.join(distDir, 'en.html'), page({ main: '<h1>Home</h1>' }));
    await mkdir(path.join(distDir, 'en', 'tools', 'x'), { recursive: true });
    await writeFile(
      path.join(distDir, 'en', 'tools', 'x', 'index.html'),
      page({ main: '<h1>Tool</h1>' })
    );

    const manifest = stampSitemap(distDir, null, '2026-12-19');

    expect(Object.keys(manifest.pages).sort()).toEqual(['/en', '/en/tools/x']);
    expect(manifest.pages['/en'].lastmod).toBeUndefined();

    const written = await readFile(path.join(distDir, 'sitemap.xml'), 'utf8');
    expect(written).toBe(withLastmod(SITEMAP_XML, manifest));

    const manifestFile = JSON.parse(await readFile(path.join(distDir, MANIFEST_FILE), 'utf8'));
    expect(manifestFile).toEqual(manifest);
  });

  it('throws when the sitemap lists a URL with no built file', async () => {
    await writeFile(path.join(distDir, 'sitemap.xml'), SITEMAP_XML);
    await writeFile(path.join(distDir, 'en.html'), page());

    expect(() => stampSitemap(distDir, null, '2026-12-19')).toThrow(
      'The sitemap lists /en/tools/x, which the export did not build'
    );
  });
});

describe('stamp-sitemap-lastmod fetchPublishedManifest', () => {
  function response(status: number, body: unknown = {}) {
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    };
  }

  it('resolves null when nothing was published', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(response(404));

    await expect(fetchPublishedManifest({ fetchImpl, attempts: 3 })).resolves.toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('resolves the JSON of a published manifest', async () => {
    const manifest = { version: FINGERPRINT_VERSION, pages: { '/en': { hash: 'aaa' } } };
    const fetchImpl = jest.fn().mockResolvedValue(response(200, manifest));

    await expect(fetchPublishedManifest({ fetchImpl })).resolves.toEqual(manifest);
  });

  it('rejects after exactly the given number of attempts on a server error', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(response(500));

    await expect(fetchPublishedManifest({ fetchImpl, attempts: 3 })).rejects.toThrow('HTTP 500');
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('retries a network error and resolves the JSON of the next attempt', async () => {
    const manifest = { version: FINGERPRINT_VERSION, pages: {} };
    const fetchImpl = jest
      .fn()
      .mockRejectedValueOnce(new Error('socket hang up'))
      .mockResolvedValueOnce(response(200, manifest));

    await expect(fetchPublishedManifest({ fetchImpl, attempts: 3 })).resolves.toEqual(manifest);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
