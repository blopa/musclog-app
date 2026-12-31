import { WORKOUT } from '../../../utils/cloud/documentKeys';
import type { DocumentRows } from '../../../utils/cloud/documentRows';
import { type DocumentAddress, DocumentCipher } from './documentCipher';
import { fromHex, hex } from './encoding';
import { ApiError } from './http';
import { isLive, wallClock } from './rows';
import { FoodTable, holdsFoods, loadFoodTable } from './sharedFoods';

const MAX_ATTEMPTS = 5;
const MAX_DOCUMENT_BYTES = 256 * 1024;
const PAGE_DOCUMENTS = 24;
const PAGE_BYTES = 96 * 1024;

export const ROWS_PER_SAVE = 2;

const NEXT_SEQ = 'SELECT COALESCE(MAX(seq), 0) + 1 FROM documents WHERE account_id = ?1';

const READ = `SELECT kind, doc_key AS key, seq, version, hex(body) AS body
  FROM json_each(?2) AS wanted
  CROSS JOIN documents ON account_id = ?1 AND kind = wanted.value ->> 0 AND doc_key = wanted.value ->> 1`;

const READ_WORKOUTS = `SELECT kind, doc_key AS key, seq, hex(body) AS body FROM documents
  WHERE account_id = ?1 AND kind = '${WORKOUT}' AND day BETWEEN ?2 AND ?3
  ORDER BY day DESC, seq DESC LIMIT ?4`;

const INSERT = `INSERT INTO documents (account_id, kind, doc_key, seq, version, body, day)
  SELECT ?1, ?2, ?3, (${NEXT_SEQ}), 1, unhex(?4), ?5
  WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?1)
  ON CONFLICT (account_id, kind, doc_key) DO NOTHING RETURNING seq`;

const REPLACE = `UPDATE documents SET seq = (${NEXT_SEQ}), version = version + 1, body = unhex(?4), day = ?5
  WHERE account_id = ?1 AND kind = ?2 AND doc_key = ?3 AND version = ?6 RETURNING seq`;

const FAIL_IF_CHANGED = `SELECT json(IIF(COUNT(*) = 0, '0', 'changed')) FROM json_each(?2) AS seen
  LEFT JOIN documents ON account_id = ?1 AND kind = seen.value ->> 0 AND doc_key = seen.value ->> 1
  WHERE COALESCE(version, 0) <> seen.value ->> 2`;

const PAGE = `SELECT kind, key, seq, body, found FROM (
    SELECT kind, key, seq, hex(body) AS body, COUNT(*) OVER () AS found,
           SUM(length(body)) OVER (ORDER BY seq) - length(body) AS bytes_before
    FROM (
      SELECT kind, doc_key AS key, seq, body FROM documents
      WHERE account_id = ?1 AND seq > ?2 ORDER BY seq LIMIT ${PAGE_DOCUMENTS + 1}
    )
  ) WHERE bytes_before < ${PAGE_BYTES} ORDER BY seq LIMIT ${PAGE_DOCUMENTS}`;

interface StoredRow extends DocumentAddress {
  seq: number;
  body: string;
}

interface Current {
  seq: number;
  version: number;
  bytes: number;
  rows: DocumentRows;
}

export interface Revision {
  address: DocumentAddress;
  revise: (current: DocumentRows) => DocumentRows | null;
  offered?: DocumentRows;
}

export type SaveOutcome =
  | { status: 'saved'; address: DocumentAddress; seq: number; previousSeq: number }
  | { status: 'unchanged'; address: DocumentAddress; previousSeq: number }
  | { status: 'too_large'; address: DocumentAddress };

export interface SaveCost {
  rows: number;
  bytes: number;
}

export interface SavedDocuments {
  outcomes: SaveOutcome[];
  cost: SaveCost;
}

interface Attempt extends SavedDocuments {
  lost: Revision[];
}

export interface PageDocument extends DocumentAddress {
  seq: number;
  rowsJson: string;
}

export interface Page {
  seq: number;
  more: boolean;
  documents: PageDocument[];
}

export const addressId = ({ kind, key }: DocumentAddress): string => `${kind}/${key}`;

export class DocumentStore {
  private readonly cipher: DocumentCipher;

  constructor(
    private readonly db: D1Database,
    secret: string,
    private readonly accountId: string
  ) {
    this.cipher = new DocumentCipher(secret, accountId);
  }

  async read(addresses: DocumentAddress[]): Promise<DocumentRows[]> {
    const stored = await this.load(addresses);
    const opened = addresses.map((address) => stored.get(addressId(address))?.rows ?? {});
    const foods = await loadFoodTable(
      this.db,
      opened.filter((_, index) => holdsFoods(addresses[index]!.kind))
    );

    return opened.map((rows, index) =>
      holdsFoods(addresses[index]!.kind) ? foods.unfold(rows) : rows
    );
  }

  async readWorkouts(fromDay: string, toDay: string, limit: number): Promise<DocumentRows[]> {
    const { results } = await this.db
      .prepare(READ_WORKOUTS)
      .bind(this.accountId, fromDay, toDay, limit)
      .all<StoredRow>();

    return Promise.all(
      results.map((row) => this.cipher.open<DocumentRows>(row, fromHex(row.body)))
    );
  }

  async save(revisions: Revision[]): Promise<SavedDocuments> {
    return this.untilSaved(revisions, (waiting) => this.attempt(waiting));
  }

  async saveTogether(revisions: Revision[]): Promise<SavedDocuments> {
    return this.untilSaved(revisions, async (waiting) => {
      const attempt = await this.attempt(waiting, { isAllOrNothing: true });
      return attempt.lost.length > 0 ? { ...attempt, outcomes: [], lost: waiting } : attempt;
    });
  }

  async changedSince(since: number, known: ReadonlySet<string> = new Set()): Promise<Page> {
    const { results } = await this.db
      .prepare(PAGE)
      .bind(this.accountId, since)
      .all<StoredRow & { found: number }>();
    const fresh = results.filter((row) => !known.has(addressId(row)));
    const texts = await Promise.all(
      fresh.map((row) => this.cipher.openText(row, fromHex(row.body)))
    );
    const foods = await loadFoodTable(
      this.db,
      texts.flatMap((text, index) =>
        holdsFoods(fresh[index]!.kind) ? [JSON.parse(text) as DocumentRows] : []
      )
    );

    return {
      seq: results.at(-1)?.seq ?? since,
      more: results.length < (results[0]?.found ?? 0),
      documents: fresh.map(({ kind, key, seq }, index) => {
        const text = texts[index]!;
        return {
          kind,
          key,
          seq,
          rowsJson: holdsFoods(kind)
            ? JSON.stringify(foods.unfold(JSON.parse(text) as DocumentRows))
            : text,
        };
      }),
    };
  }

  private async load(addresses: DocumentAddress[]): Promise<Map<string, Current>> {
    const { results } = await this.db
      .prepare(READ)
      .bind(this.accountId, JSON.stringify(addresses.map(({ kind, key }) => [kind, key])))
      .all<StoredRow & { version: number }>();
    const opened = await Promise.all(
      results.map(async (row): Promise<[string, Current]> => {
        const body = fromHex(row.body);
        return [
          addressId(row),
          {
            seq: row.seq,
            version: row.version,
            bytes: body.byteLength,
            rows: await this.cipher.open<DocumentRows>(row, body),
          },
        ];
      })
    );

    return new Map(opened);
  }

  private async untilSaved(
    revisions: Revision[],
    attempt: (waiting: Revision[]) => Promise<Attempt>
  ): Promise<SavedDocuments> {
    const outcomes: SaveOutcome[] = [];
    const cost: SaveCost = { rows: 0, bytes: 0 };
    let waiting = revisions;

    for (let attempts = 0; waiting.length > 0; attempts += 1) {
      if (attempts === MAX_ATTEMPTS) {
        throw new ApiError('busy', { retry_after: 2 });
      }

      const done = await attempt(waiting);
      outcomes.push(...done.outcomes);
      cost.rows += done.cost.rows;
      cost.bytes += done.cost.bytes;
      waiting = done.lost;
    }

    return { outcomes, cost };
  }

  private async attempt(revisions: Revision[], { isAllOrNothing = false } = {}): Promise<Attempt> {
    const outcomes: SaveOutcome[] = [];
    const stored = await this.load(revisions.map(({ address }) => address));
    const foodRevisions = revisions.filter(({ address }) => holdsFoods(address.kind));
    const foods = await loadFoodTable(
      this.db,
      foodRevisions.map(({ address }) => stored.get(addressId(address))?.rows ?? {}),
      foodRevisions.map(({ offered }) => offered ?? {})
    );
    const cost: SaveCost = { rows: foods.contributed, bytes: 0 };
    const writes: {
      revision: Revision;
      previousSeq: number;
      grownBy: number;
      statement: D1PreparedStatement;
    }[] = [];

    for (const revision of revisions) {
      const { address, revise } = revision;
      const current = stored.get(addressId(address));
      const previousSeq = current?.seq ?? 0;
      const next = reviseRows(address, current?.rows ?? {}, revise, foods);

      if (next === null) {
        outcomes.push({ status: 'unchanged', address, previousSeq });
        continue;
      }

      const body = await this.cipher.seal(address, next);

      if (body.byteLength > MAX_DOCUMENT_BYTES) {
        if (isAllOrNothing) {
          throw new ApiError('body_too_large');
        }

        outcomes.push({ status: 'too_large', address });
        continue;
      }

      writes.push({
        revision,
        previousSeq,
        grownBy: body.byteLength - (current?.bytes ?? 0),
        statement: this.write(address, body, dayOf(address, next), current?.version),
      });
    }

    const statements = writes.map(({ statement }) => statement);
    const results = isAllOrNothing
      ? await this.writeUnlessChanged(stored, revisions, statements)
      : await this.writeEach(statements);
    const lost: Revision[] = [];

    writes.forEach(({ revision, previousSeq, grownBy }, index) => {
      const seq = results[index]?.results[0]?.seq;

      if (seq === undefined) {
        lost.push(revision);
        return;
      }

      outcomes.push({ status: 'saved', address: revision.address, seq, previousSeq });
      cost.rows += ROWS_PER_SAVE;
      cost.bytes += grownBy;
    });

    return { outcomes, cost, lost };
  }

  private async writeEach(statements: D1PreparedStatement[]): Promise<D1Result<{ seq: number }>[]> {
    return statements.length > 0 ? this.db.batch<{ seq: number }>(statements) : [];
  }

  private async writeUnlessChanged(
    stored: ReadonlyMap<string, Current>,
    revisions: Revision[],
    statements: D1PreparedStatement[]
  ): Promise<D1Result<{ seq: number }>[]> {
    if (statements.length === 0) {
      return [];
    }

    const seen = revisions.map(({ address }) => [
      address.kind,
      address.key,
      stored.get(addressId(address))?.version ?? 0,
    ]);
    const guard = this.db.prepare(FAIL_IF_CHANGED).bind(this.accountId, JSON.stringify(seen));

    try {
      const [, ...results] = await this.db.batch<{ seq: number }>([guard, ...statements]);
      return results;
    } catch (error) {
      if (String(error).includes('malformed JSON')) {
        return [];
      }

      throw error;
    }
  }

  private write(
    { kind, key }: DocumentAddress,
    body: Uint8Array,
    day: string,
    version: number | undefined
  ): D1PreparedStatement {
    return version === undefined
      ? this.db.prepare(INSERT).bind(this.accountId, kind, key, hex(body), day)
      : this.db.prepare(REPLACE).bind(this.accountId, kind, key, hex(body), day, version);
  }
}

function dayOf({ kind }: DocumentAddress, rows: DocumentRows): string {
  const log = kind === WORKOUT ? rows.workout_logs?.find(isLive) : undefined;
  return log ? wallClock(log, 'started_at').day : '';
}

function reviseRows(
  { kind }: DocumentAddress,
  current: DocumentRows,
  revise: Revision['revise'],
  foods: FoodTable
): DocumentRows | null {
  if (!holdsFoods(kind)) {
    return revise(current);
  }

  const next = revise(foods.unfold(current));
  return next && foods.fold(next);
}
