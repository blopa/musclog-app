const ledger = require('../presence/ledger') as {
  ASO_TARGET: RegExp;
  LEDGER_STATUSES: string[];
  asoEntries: (entries: LedgerEntry[]) => LedgerEntry[];
  dueEntries: (entries: LedgerEntry[], today: string) => LedgerEntry[];
  ledgerStatus: (entry: LedgerEntry) => string;
  parseLedger: (markdown: string) => LedgerEntry[];
};

type LedgerEntry = {
  date: string;
  change: string;
  target: string;
  evidence: string;
  reviewOn: string | null;
  status?: string;
};

const LEDGER = `# Online presence

## Change ledger

| Date | Change | Target | Evidence | Review on | Status |
| --- | --- | --- | --- | --- | --- |
| none yet | | | | | |
| 2026-01-10 | Prepared new title | \`play:en-US:title\` | 40 impressions | 2026-02-10 | completed |
| 2026-01-12 | Rewrote intro | \`/tools/one-rep-max\` | Search Console | 2026-02-12 |
| 2026-01-13 | Changed keywords | \`appstore:de-DE:keywords\` | ranks | 2026-02-13 | done |
| 2026-01-14 | Prepared alt text | \`play-listing\` | audit | 2026-02-14 |
| 2026-01-15 | Published screenshot copy | \`kw:google-play:us-en:gym log\` | rank | 2026-02-15 | Running |
| 2026-01-16 | Trimmed footer | \`/tools/protein-calculator\` | none | soon |

## Next

| 2026-01-20 | Not in this section | \`play:en-US:title\` | x | 2026-02-20 |
`;

function entries(markdown: string): LedgerEntry[] {
  return ledger.parseLedger(markdown);
}

describe('parseLedger', () => {
  it('parses a five-column row without a status cell', () => {
    const [row] = entries(
      '## Change ledger\n\n| Date | Change | Target | Evidence | Review on |\n| --- | --- | --- | --- | --- |\n| 2026-01-10 | Prepared title | `play:en-US:title` | 40 impressions | 2026-02-10 |\n'
    );

    expect(row).toEqual({
      date: '2026-01-10',
      change: 'Prepared title',
      target: 'play:en-US:title',
      evidence: '40 impressions',
      reviewOn: '2026-02-10',
    });
  });

  it('reads the status from the sixth column when it is a known status', () => {
    const parsed = entries(LEDGER);

    expect(parsed[0]).toMatchObject({ target: 'play:en-US:title', status: 'completed' });
    expect(parsed[4]).toMatchObject({ status: 'running' });
  });

  it('leaves the status off when the sixth column is not a known status', () => {
    const parsed = entries(LEDGER);

    expect(parsed[1]).not.toHaveProperty('status');
    expect(parsed[1]).toMatchObject({ change: 'Rewrote intro' });
  });

  it('ignores the header, separator, placeholder and rows outside the ledger section', () => {
    expect(entries(LEDGER).map((row) => row.date)).toEqual([
      '2026-01-10',
      '2026-01-12',
      '2026-01-13',
      '2026-01-14',
      '2026-01-15',
      '2026-01-16',
    ]);
  });

  it('reads a review date that is not an ISO day as null', () => {
    const parsed = entries(LEDGER);

    expect(parsed[5].reviewOn).toBeNull();
  });

  it('returns no entries when the markdown has no change ledger heading', () => {
    expect(entries('# Something else\n\n| 2026-01-10 | a | b | c | 2026-02-10 |\n')).toEqual([]);
  });
});

describe('ledgerStatus', () => {
  it('uses the explicit status when the row has one', () => {
    expect(
      ledger.ledgerStatus({
        date: '2026-01-15',
        change: 'Published screenshot copy',
        target: 'x',
        evidence: '',
        reviewOn: null,
        status: 'inconclusive',
      })
    ).toBe('inconclusive');
  });

  it('infers prepared from a change that starts with "Prepared" when there is no status', () => {
    expect(
      ledger.ledgerStatus({
        date: '2026-01-14',
        change: 'Prepared alt text',
        target: 'x',
        evidence: '',
        reviewOn: null,
      })
    ).toBe('prepared');
  });

  it('infers published for any other change without a status', () => {
    expect(
      ledger.ledgerStatus({
        date: '2026-01-12',
        change: 'Rewrote intro',
        target: 'x',
        evidence: '',
        reviewOn: null,
      })
    ).toBe('published');
  });
});

describe('LEDGER_STATUSES', () => {
  it('lists the six lifecycle statuses in order', () => {
    expect(ledger.LEDGER_STATUSES).toEqual([
      'proposed',
      'prepared',
      'published',
      'running',
      'completed',
      'inconclusive',
    ]);
  });
});

describe('asoEntries', () => {
  it('keeps app store and listing targets and drops website paths', () => {
    const targets = [
      'play:en-US:title',
      'appstore:de-DE:keywords',
      'kw:google-play:us-en:gym log',
      'play-listing',
      '/tools/one-rep-max',
    ];
    const all = targets.map((target, index) => ({
      date: `2026-01-0${index + 1}`,
      change: 'c',
      target,
      evidence: '',
      reviewOn: null,
    }));

    expect(ledger.asoEntries(all).map((row) => row.target)).toEqual(targets.slice(0, 4));
  });

  it('matches the ASO target pattern exactly, not by substring', () => {
    expect(ledger.ASO_TARGET.test('/tools/play:en')).toBe(false);
    expect(ledger.ASO_TARGET.test('play-listing-old')).toBe(false);
  });
});

describe('dueEntries with the status field', () => {
  it('still selects entries whose review date is today or earlier, whatever their status', () => {
    const parsed = entries(LEDGER);

    expect(ledger.dueEntries(parsed, '2026-02-13').map((row) => row.date)).toEqual([
      '2026-01-10',
      '2026-01-12',
      '2026-01-13',
    ]);
  });

  it('never selects an entry without a review date', () => {
    expect(ledger.dueEntries(entries(LEDGER), '2030-01-01').map((row) => row.date)).not.toContain(
      '2026-01-16'
    );
  });
});
