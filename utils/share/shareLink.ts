import { Buffer } from 'buffer';

import { buildOpenHttpsUrl } from '@/utils/openLink';
import type { LocalizeFoundationFood } from '@/utils/optical/gameBoyFoodMapping';
import { gunzipChunked, gzipChunked, OpticalInflateTooLargeError } from '@/utils/optical/gzip';
import { utf8Decode, utf8Encode } from '@/utils/optical/utf8';
import { parseIncomingShareJson } from '@/utils/share/parseIncomingShare';
import { type MusclogShareEnvelope, MusclogShareError } from '@/utils/share/shareEnvelope';

export const SHARE_LINK_PAYLOAD_PREFIX = 'z1.';

export const MAX_SHARE_LINK_JSON_BYTES = 1024 * 1024;

const LATER_PAYLOAD_PREFIX = /^z\d+\./;
const BASE64URL_BODY = /^[A-Za-z0-9_-]+$/;
const COLUMNS_STAMPED_ON_IMPORT = new Set(['created_at', 'updated_at']);

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  if (!BASE64URL_BODY.test(text) || text.length % 4 === 1) {
    throw new MusclogShareError('malformed', 'Share link payload is not base64url');
  }

  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

export function compactShareEnvelope<TEnvelope extends MusclogShareEnvelope>(
  envelope: TEnvelope
): TEnvelope {
  const records = Object.fromEntries(
    Object.entries(envelope.records).map(([table, rows]) => [
      table,
      rows.map((row) =>
        Object.fromEntries(
          Object.entries(row).filter(([column]) => !COLUMNS_STAMPED_ON_IMPORT.has(column))
        )
      ),
    ])
  );

  return { ...envelope, records };
}

export async function encodeShareLinkPayload(json: string): Promise<string> {
  const compressed = await gzipChunked(utf8Encode(json), { level: 9 });
  return `${SHARE_LINK_PAYLOAD_PREFIX}${toBase64Url(compressed)}`;
}

export async function decodeShareLinkPayload(payload: string): Promise<string> {
  const text = payload.trim();
  if (text.startsWith('{')) {
    return text;
  }

  if (!text.startsWith(SHARE_LINK_PAYLOAD_PREFIX)) {
    if (LATER_PAYLOAD_PREFIX.test(text)) {
      throw new MusclogShareError('unsupported-envelope', 'Share link uses a newer encoding');
    }

    throw new MusclogShareError('malformed', 'Share link payload is not recognised');
  }

  const compressed = fromBase64Url(text.slice(SHARE_LINK_PAYLOAD_PREFIX.length));
  try {
    return utf8Decode(await gunzipChunked(compressed, MAX_SHARE_LINK_JSON_BYTES));
  } catch (error) {
    if (error instanceof OpticalInflateTooLargeError) {
      throw new MusclogShareError('too-large', 'Share link payload inflates past the limit');
    }

    throw new MusclogShareError('malformed', 'Share link payload does not inflate');
  }
}

export async function buildShareLinkUrl(envelope: MusclogShareEnvelope): Promise<string> {
  const payload = await encodeShareLinkPayload(JSON.stringify(compactShareEnvelope(envelope)));
  return buildOpenHttpsUrl({ kind: 'share', payload });
}

export async function readShareLinkPayload(
  payload: string,
  localizeFood?: LocalizeFoundationFood
): Promise<MusclogShareEnvelope> {
  return parseIncomingShareJson(await decodeShareLinkPayload(payload), localizeFood);
}
