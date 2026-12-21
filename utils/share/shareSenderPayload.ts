import {
  OPTICAL_EXPORT_VERSION_SHARE,
  OPTICAL_PAYLOAD_KIND_SHARE,
} from '@/utils/optical/container';
import type { MusclogShareEnvelope } from '@/utils/share/shareEnvelope';

export type SharePhotoOutcome = 'embedded' | 'linked' | 'none' | 'unavailable';

export interface ShareBuild<TEnvelope extends MusclogShareEnvelope = MusclogShareEnvelope> {
  envelope: TEnvelope;
  photo: SharePhotoOutcome;
}

export function shareSenderPayload(build: ShareBuild) {
  return {
    exportVersion: OPTICAL_EXPORT_VERSION_SHARE,
    json: JSON.stringify(build.envelope),
    payloadKind: OPTICAL_PAYLOAD_KIND_SHARE,
    photo: build.photo,
  };
}
