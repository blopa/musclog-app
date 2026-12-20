import { CURRENT_DATABASE_VERSION } from '@/constants/database';
import type { OpticalReceiverPhase, OpticalReceiverState } from '@/hooks/useOpticalReceiver';
import {
  OPTICAL_PAYLOAD_KIND_DATABASE,
  OPTICAL_PAYLOAD_KIND_SHARE,
  type OpticalContainerMeta,
} from '@/utils/optical/container';
import type { MusclogShareEnvelope, MusclogShareErrorCode } from '@/utils/share/shareEnvelope';

export type ParsedShare =
  | { envelope: MusclogShareEnvelope; code?: undefined }
  | { code: MusclogShareErrorCode; envelope?: undefined };

export interface OpticalReceiveScreenInput {
  phase: OpticalReceiverPhase;
  meta?: OpticalContainerMeta;
  accept: 'any' | 'database' | 'share';
  errorCode?: OpticalReceiverState['errorCode'];
  parsedShare?: ParsedShare;
}

export type OpticalReceiveScreen =
  | { kind: 'scanning' }
  | { kind: 'refused'; reason: 'database' | 'share' | 'unknown-payload' }
  | { kind: 'unpacking' }
  | { kind: 'passphrase'; wrongPassphrase: boolean }
  | { kind: 'database'; meta: OpticalContainerMeta; tooNew: boolean }
  | { kind: 'share'; envelope: MusclogShareEnvelope }
  | { kind: 'share-unreadable'; tooNew: boolean }
  | { kind: 'error'; checksumFailed: boolean };

function shareErrorMeansTooNew(code?: MusclogShareErrorCode): boolean {
  return (
    code === 'unsupported-envelope' ||
    code === 'unsupported-kind' ||
    code === 'unsupported-kind-version'
  );
}

export function resolveOpticalReceiveScreen(
  input: OpticalReceiveScreenInput
): OpticalReceiveScreen {
  const { accept, errorCode, meta, parsedShare, phase } = input;
  const isDatabase = meta?.payloadKind === OPTICAL_PAYLOAD_KIND_DATABASE;
  const isShare = meta?.payloadKind === OPTICAL_PAYLOAD_KIND_SHARE;

  if (meta) {
    if (accept === 'share' && isDatabase) {
      return { kind: 'refused', reason: 'database' };
    }

    if (accept === 'database' && isShare) {
      return { kind: 'refused', reason: 'share' };
    }

    if (!isDatabase && !isShare) {
      return { kind: 'refused', reason: 'unknown-payload' };
    }
  }

  switch (phase) {
    case 'collecting':
      return { kind: 'scanning' };
    case 'unpacking':
      return { kind: 'unpacking' };
    case 'passphrase':
      return { kind: 'passphrase', wrongPassphrase: errorCode === 'bad-passphrase' };
    case 'error':
      return { kind: 'error', checksumFailed: errorCode === 'checksum-failed' };
    case 'verified':
      if (isShare) {
        return parsedShare?.envelope
          ? { kind: 'share', envelope: parsedShare.envelope }
          : { kind: 'share-unreadable', tooNew: shareErrorMeansTooNew(parsedShare?.code) };
      }

      if (meta && isDatabase) {
        return { kind: 'database', meta, tooNew: meta.exportVersion > CURRENT_DATABASE_VERSION };
      }

      return { kind: 'error', checksumFailed: false };
  }
}
