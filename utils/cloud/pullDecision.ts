import type { SyncRow } from './documentRows';

export interface LocalVersion {
  updatedAt: number;
  isGone: boolean;
  isClean: boolean;
}

export type Preference = 'newest' | 'pulled' | 'local' | 'either';

export interface PullSituation {
  local: LocalVersion;
  pulled: Pick<SyncRow, 'updated_at' | 'gone'>;
  prefer: Preference;
  document: string;
  knownDocument: string;
  hasLeftKnownDocument: boolean;
  hasMoreColumns: boolean;
}

export interface PullDecision {
  apply: boolean;
  document: string;
  resend: boolean;
  outbid: boolean;
}

const NOWHERE = '';

function pulledWins({ local, pulled, prefer, document, knownDocument }: PullSituation): boolean {
  const isServersCopy = local.isClean && knownDocument === document;

  if (prefer === 'pulled' || isServersCopy) {
    return true;
  }

  return (
    pulled.updated_at > local.updatedAt ||
    (pulled.updated_at === local.updatedAt && pulled.gone !== undefined)
  );
}

export function decidePull(situation: PullSituation): PullDecision {
  const { local, pulled, prefer, document, knownDocument, hasLeftKnownDocument } = situation;
  const isElsewhere = knownDocument !== NOWHERE && knownDocument !== document;
  const isStillElsewhere = isElsewhere && !hasLeftKnownDocument;
  const settled = {
    document: isStillElsewhere ? knownDocument : document,
    resend: isStillElsewhere,
    outbid: false,
  };
  const isSame =
    pulled.updated_at === local.updatedAt && (pulled.gone !== undefined) === local.isGone;
  const isFuller = isSame && situation.hasMoreColumns;

  if (prefer === 'either' || (prefer !== 'pulled' && isSame && !isFuller)) {
    return { ...settled, apply: false };
  }

  if (prefer !== 'local' && (isFuller || pulledWins(situation))) {
    return { ...settled, apply: true };
  }

  if (isElsewhere && pulled.gone) {
    return { apply: false, document: knownDocument, resend: false, outbid: false };
  }

  return {
    apply: false,
    document,
    resend: true,
    outbid: prefer === 'local' && pulled.updated_at >= local.updatedAt,
  };
}
