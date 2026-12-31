import {
  MAX_PUSHED_DOCUMENTS,
  type SyncRequest,
  type SyncResponse,
} from '@/utils/cloud/apiContract';
import { reportMessage } from '@/utils/sentry';

import { type AppliedRow, Inbox } from './inbox';
import { Ledger } from './ledger';
import { Outbox } from './outbox';
import { Settlement } from './settle';
import { startOver } from './startOver';
import { WireIds } from './wireIds';

export interface SyncPosition {
  since: number;
  hasJoined: boolean;
  isRereading: boolean;
  epoch: string | null;
}

export interface SyncSession {
  position: SyncPosition;
  timeZone: string;
  send: (request: SyncRequest) => Promise<SyncResponse>;
  save: (position: SyncPosition, response: SyncResponse) => Promise<void>;
  onApplied: (rows: AppliedRow[]) => void;
  shouldStop: () => boolean;
}

export async function runSync(session: SyncSession): Promise<void> {
  let position: SyncPosition | null = session.position;

  while (position) {
    position = await syncFrom(position, session);
  }
}

const passOver = (ledger: Ledger, wireIds: WireIds, isJoining: boolean) => ({
  inbox: new Inbox(ledger, wireIds, isJoining),
  settlement: new Settlement(ledger, isJoining),
});

async function syncFrom(
  { hasJoined, epoch, ...position }: SyncPosition,
  { timeZone, send, save, onApplied, shouldStop }: SyncSession
): Promise<SyncPosition | null> {
  let { since, isRereading } = position;
  const ledger = new Ledger();
  const wireIds = new WireIds(ledger);
  const outbox = new Outbox(ledger, wireIds);
  let pass = passOver(ledger, wireIds, !hasJoined);
  let documentsLeft = MAX_PUSHED_DOCUMENTS;
  let isCaughtUp = false;

  while (!shouldStop()) {
    const maySend = hasJoined && !isRereading && documentsLeft > 0;
    const shipment = maySend ? await outbox.next(documentsLeft) : null;

    if (isCaughtUp && !shipment) {
      return null;
    }

    const response = await send({
      since,
      time_zone: timeZone,
      known_columns: shipment?.knownColumns ?? {},
      documents: shipment?.documents ?? [],
    });

    if (shouldStop()) {
      return null;
    }

    if (epoch !== null && response.epoch !== epoch) {
      await startOver();
      const start = { since: 0, hasJoined, isRereading: true, epoch: response.epoch };
      await save(start, response);
      return start;
    }

    if (shipment && response.push === 'stored') {
      response.too_large.forEach(({ kind }) => reportMessage(`cloud-document-too-large: ${kind}`));
      await outbox.settle(shipment);
    }

    documentsLeft = response.push === 'full' ? 0 : response.documents_left_today;
    const applied = await pass.inbox.apply(response.documents);
    pass.settlement.note(applied);
    onApplied(applied);
    since = response.seq;
    isCaughtUp = !response.more;

    if (isCaughtUp) {
      onApplied(await pass.settlement.run());
      pass = passOver(ledger, wireIds, false);
      hasJoined = true;
      isRereading = false;
    }

    await save({ since, hasJoined, isRereading, epoch: response.epoch }, response);
  }

  return null;
}
