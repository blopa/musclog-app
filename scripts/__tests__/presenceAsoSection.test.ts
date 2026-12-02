import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

type Latest = { name: string; digest: Record<string, unknown> } | null;

const section = require('../presence/asoSection') as {
  asoSectionForPresence: (options?: { dir?: string; now?: Date }) => string;
  readLatestAsoDigest: (dir?: string) => Latest;
  renderAsoSection: (latest: Latest, options?: { now?: Date }) => string;
};

const NOW = new Date('2026-12-04T12:00:00Z');

const digest = {
  generatedAt: '2026-12-02T16:07:44.870Z',
  discoverability: {
    stores: {
      'app-store': {
        tracked: 24,
        measured: 0,
        ranked: 0,
        notInDepth: 0,
        failedLast: 0,
        notListed: 24,
        top10: 0,
        visibilityIndex: null,
      },
      'google-play': {
        tracked: 23,
        measured: 23,
        ranked: 4,
        notInDepth: 19,
        failedLast: 1,
        notListed: 0,
        top10: 2,
        visibilityIndex: 7.5,
      },
    },
    newlyRanked: [{}, {}],
    lost: [],
    improved: [{}],
    declined: [],
  },
  dataQuality: { failed: { rankings: 'timeout' }, unavailable: { 'apple-ads': 'not set up' } },
  actions: [
    { title: 'One', effort: 'tiny', confidence: 'high' },
    { title: 'Two', effort: 'small', confidence: 'medium' },
    { title: 'Three', effort: 'medium', confidence: 'low' },
    { title: 'Four', effort: 'medium', confidence: 'low' },
  ],
};

let dir = '';

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'aso-section-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function writeDigest(name: string, content: string) {
  await mkdir(path.join(dir, name), { recursive: true });
  await writeFile(path.join(dir, name, 'digest.json'), content);
}

describe('presence report: App store discoverability section', () => {
  it('adds nothing when no ASO snapshot exists, with no config needed', () => {
    expect(section.asoSectionForPresence({ dir: path.join(dir, 'missing'), now: NOW })).toBe('');
    expect(section.asoSectionForPresence({ dir, now: NOW })).toBe('');
  });

  it('reads the newest snapshot and skips unreadable ones', async () => {
    await writeDigest('2026-11-20-10-00', JSON.stringify({ generatedAt: '2026-11-20T10:00:00Z' }));
    await writeDigest('2026-12-02-16-07', JSON.stringify(digest));
    await writeDigest('2026-12-03-09-00', '{ not json');

    expect(section.readLatestAsoDigest(dir)?.name).toBe('2026-12-02-16-07');
  });

  it('summarises each store, movement, failures and the top three actions', async () => {
    await writeDigest('2026-12-02-16-07', JSON.stringify(digest));

    const text = section.asoSectionForPresence({ dir, now: NOW });

    expect(text).toContain('## App store discoverability (ASO)');
    expect(text).toContain('2026-12-02 (1 days ago)');
    expect(text).toContain('proxies from public storefront search');
    expect(text).toContain('`.presence/aso/snapshots/2026-12-02-16-07/report.md`');
    expect(text).toContain('- App Store: 24 keywords tracked, not listed in this store yet.');
    expect(text).toContain(
      '- Google Play: 23 tracked, 4 ranked, 2 in the top 10, 19 not in the searched depth, 1 failed last run, visibility index 7.5.'
    );
    expect(text).toContain('Movement since the last observation: 2 newlyRanked, 1 improved.');
    expect(text).toContain('ASO sources that failed last run: rankings.');
    expect(text).toContain('- One (tiny, high)');
    expect(text).toContain('- Three (medium, low)');
    expect(text).not.toContain('- Four');
  });

  it('tolerates a digest with no sections', () => {
    const text = section.renderAsoSection({ name: '2026-12-02-16-07', digest: {} }, { now: NOW });

    expect(text).toContain('## App store discoverability (ASO)');
    expect(text).not.toContain('undefined');
  });
});
