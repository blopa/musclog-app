import type { CameraFrame } from '@/components/CameraView';
import {
  combineLabelFrames,
  frameScore,
  keepRecentFrames,
  type LabelFrame,
  type LabelReading,
  labelReadingKey,
} from '@/utils/liveLabel';
import { nutritionRules } from '@/utils/rules/nutrition';

export type LabelPhoto = CameraFrame & { isPreview: boolean };

export type LabelCapture = LabelReading & { photo?: LabelPhoto };

export type LiveLabelSession = {
  frames: LabelFrame[];
  framesRead: number;
  clearest?: { photo: LabelPhoto; score: number; frameNumber: number };
  handedOutPhoto?: LabelPhoto;
  isHandedOut: boolean;
  lockedKey?: string;
};

type Step = { session: LiveLabelSession; unusedUris: string[] };

const { windowFrames } = nutritionRules.liveLabel;

export const NEW_LIVE_LABEL_SESSION: LiveLabelSession = {
  frames: [],
  framesRead: 0,
  isHandedOut: false,
};

const NOTHING_SEEN: LabelFrame = { values: {}, looksLikeLabel: false };

const urisOf = (...photos: (LabelPhoto | undefined)[]): string[] =>
  photos.flatMap((photo) => (photo ? [photo.uri] : []));

export const liveLabelPhotoUris = ({ clearest, handedOutPhoto }: LiveLabelSession): string[] =>
  urisOf(clearest?.photo, handedOutPhoto);

export function captureLiveLabel(session: LiveLabelSession): Step & { capture: LabelCapture } {
  const { clearest, handedOutPhoto } = session;
  const photo = clearest?.photo ?? handedOutPhoto;

  return {
    session: { ...session, clearest: undefined, handedOutPhoto: photo, isHandedOut: true },
    unusedUris: clearest ? urisOf(handedOutPhoto) : [],
    capture: { ...combineLabelFrames(session.frames), photo },
  };
}

function withClearestPhoto(
  session: LiveLabelSession,
  frame: LabelFrame,
  captured: CameraFrame
): Step {
  const { clearest, framesRead } = session;
  const score = frameScore(frame);
  const isStale = !clearest || framesRead - clearest.frameNumber >= windowFrames;
  if (score > 0 && (isStale || score >= clearest.score)) {
    const photo = { ...captured, isPreview: true };

    return {
      session: { ...session, clearest: { photo, score, frameNumber: framesRead } },
      unusedUris: urisOf(clearest?.photo),
    };
  }

  return { session, unusedUris: [captured.uri] };
}

export function addLiveLabelFrame(
  previous: LiveLabelSession,
  read: LabelFrame,
  captured: CameraFrame,
  { onlyLabels }: { onlyLabels: boolean }
): Step & { locked?: LabelCapture } {
  const frame = onlyLabels && !read.looksLikeLabel ? NOTHING_SEEN : read;
  const earlier = previous.isHandedOut ? NEW_LIVE_LABEL_SESSION : previous;
  const added = withClearestPhoto(
    {
      ...previous,
      frames: keepRecentFrames(earlier.frames, frame),
      framesRead: earlier.framesRead + 1,
      isHandedOut: false,
    },
    frame,
    captured
  );

  const { checked } = combineLabelFrames(added.session.frames);
  const key = checked && labelReadingKey(checked);
  if (!key || key === previous.lockedKey) {
    return added;
  }

  const taken = captureLiveLabel({ ...added.session, lockedKey: key });

  return {
    session: taken.session,
    unusedUris: [...added.unusedUris, ...taken.unusedUris],
    locked: taken.capture,
  };
}

export function resetLiveLabel({ handedOutPhoto, clearest }: LiveLabelSession): Step {
  return {
    session: { ...NEW_LIVE_LABEL_SESSION, handedOutPhoto },
    unusedUris: urisOf(clearest?.photo),
  };
}
