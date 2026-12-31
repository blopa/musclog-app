import {
  type PushedDocument,
  type PushOutcome,
  type SyncRequest,
  type SyncResponse,
} from '../../../utils/cloud/apiContract';
import { type KnownColumns, mergeRows } from '../../../utils/cloud/documentRows';
import type { AccountRow } from './accounts';
import { Allowance, MeteredDocuments } from './allowance';
import type { Ctx } from './context';
import type { DocumentAddress } from './documentCipher';
import { addressId, type DocumentStore, type Page } from './documentStore';
import type { PhoneRow } from './phones';

interface Pushed {
  known: Set<string>;
  tooLarge: DocumentAddress[];
}

const NOTHING: Pushed = { known: new Set(), tooLarge: [] };

async function push(
  documents: DocumentStore,
  pushed: PushedDocument[],
  knownColumns: KnownColumns,
  { since, now }: { since: number; now: number }
): Promise<Pushed> {
  const superseded = new Set<string>();
  const { outcomes } = await documents.save(
    pushed.map(({ kind, key, rows }) => ({
      address: { kind, key },
      offered: rows,
      revise: (current) => {
        const merged = mergeRows(current, rows, { known: knownColumns, now });

        if (merged.superseded) {
          superseded.add(addressId({ kind, key }));
        }

        return merged.changed ? merged.rows : null;
      },
    }))
  );
  const known = outcomes
    .filter(
      (outcome) =>
        outcome.status !== 'too_large' &&
        outcome.previousSeq <= since &&
        !superseded.has(addressId(outcome.address))
    )
    .map(({ address }) => addressId(address));
  const tooLarge = outcomes
    .filter(({ status }) => status === 'too_large')
    .map(({ address }) => address);

  return { known: new Set(known), tooLarge };
}

function pushOutcome(allowance: Allowance, wanted: number, left: number): PushOutcome {
  if (wanted === 0) {
    return 'stored';
  }

  if (allowance.isFull) {
    return 'full';
  }

  return wanted > left ? 'paused' : 'stored';
}

function responseText(
  { documents, seq, more }: Page,
  rest: Omit<SyncResponse, 'documents' | 'seq' | 'more'>
): string {
  const pulled = documents.map(
    ({ kind, key, seq: at, rowsJson }) =>
      `{"kind":${JSON.stringify(kind)},"key":${JSON.stringify(key)},"seq":${at},"rows":${rowsJson}}`
  );

  return `${JSON.stringify({ seq, more, ...rest }).slice(0, -1)},"documents":[${pulled.join(',')}]}`;
}

export async function sync(
  ctx: Ctx,
  { account, phone }: { account: AccountRow; phone: PhoneRow },
  request: SyncRequest,
  isAssistantConnected: boolean
): Promise<string> {
  const { env, deps } = ctx;
  const { since, documents: wanted } = request;
  const allowance = new Allowance(ctx, account);
  const documents = new MeteredDocuments(ctx, account, allowance);
  const left = await allowance.documentsLeft();
  const outcome = pushOutcome(allowance, wanted.length, left);
  const pushed =
    outcome === 'stored' && wanted.length > 0
      ? await push(documents, wanted, request.known_columns, { since, now: deps.now() })
      : NOTHING;
  const page = await documents.changedSince(since, pushed.known);

  return responseText(page, {
    push: outcome,
    too_large: pushed.tooLarge,
    documents_left_today: outcome === 'stored' ? Math.max(0, left - wanted.length) : left,
    assistant_connected: isAssistantConnected,
    writes_health: phone.writes_health === 1,
    epoch: env.SYNC_EPOCH,
    access_changed_at: account.access_changed_by === phone.id ? 0 : account.access_changed_at,
  });
}
