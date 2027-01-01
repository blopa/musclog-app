import { type LabelFrame, readLabelFrame } from '@/utils/liveLabel';
import {
  addLiveLabelFrame,
  captureLiveLabel,
  liveLabelPhotoUris,
  type LiveLabelSession,
  NEW_LIVE_LABEL_SESSION,
  resetLiveLabel,
} from '@/utils/liveLabelSession';
import { nutritionRules } from '@/utils/rules/nutrition';

const read = (text: string) => readLabelFrame({ text, blocks: [] }, '');

const FULL = read(
  'Nutrition per 100 g\nEnergy 1530 kJ / 365 kcal\nFat 6.4 g\nCarbohydrate 61 g\nFibre 6.7 g\nProtein 12 g'
);
const PER_SERVING = read(
  'Nutrition per serving\nEnergy 1530 kJ / 365 kcal\nFat 6.4 g\nCarbohydrate 61 g\nFibre 6.7 g\nProtein 12 g'
);
const PARTIAL = read('Nutrition per 100 g\nFat 6.4 g\nCarbohydrate 61 g');
const FAT_ONLY = read('Nutrition per 100 g\nFat 6.4 g');
const NOT_A_LABEL: LabelFrame = { values: { fat: 3 }, looksLikeLabel: false };

const photo = (uri: string) => ({ uri });

function add(
  frames: LabelFrame[],
  from: LiveLabelSession = NEW_LIVE_LABEL_SESSION,
  onlyLabels = false
) {
  let session = from;
  const unused: string[] = [];
  const locked = [];
  for (const [index, frame] of frames.entries()) {
    const step = addLiveLabelFrame(session, frame, photo(`f${session.framesRead + index}`), {
      onlyLabels,
    });
    session = step.session;
    unused.push(...step.unusedUris);
    if (step.locked) {
      locked.push(step.locked);
    }
  }

  return { session, unused, locked };
}

describe('live label session', () => {
  it('keeps the clearest photo and gives up the others', () => {
    const first = addLiveLabelFrame(NEW_LIVE_LABEL_SESSION, PARTIAL, photo('a'), {
      onlyLabels: false,
    });
    const blurrier = addLiveLabelFrame(first.session, FAT_ONLY, photo('b'), { onlyLabels: false });

    expect(first.unusedUris).toEqual([]);
    expect(blurrier.unusedUris).toEqual(['b']);
    expect(liveLabelPhotoUris(blurrier.session)).toEqual(['a']);
  });

  it('replaces a clearest photo that has grown older than the window', () => {
    const { session } = add([PARTIAL]);
    const later = add(
      Array.from({ length: nutritionRules.liveLabel.windowFrames }, () => FAT_ONLY),
      session
    );

    expect(liveLabelPhotoUris(later.session)).not.toContain('f0');
  });

  it('locks a checked label once, with the photo that showed it', () => {
    const { locked, session } = add([FULL, FULL, FULL, FULL]);

    expect(locked).toHaveLength(1);
    expect(locked[0].checked).toEqual(expect.objectContaining({ protein: 12, kcal: 365 }));
    expect(locked[0].photo).toEqual(expect.objectContaining({ isPreview: true }));
    expect(session.handedOutPhoto).toBeDefined();
  });

  it('says so when the label it locks on is per serving', () => {
    const { locked } = add([PER_SERVING, PER_SERVING]);

    expect(locked[0].isPerServing).toBe(true);
  });

  it('starts over with the first frame after a reading was handed out', () => {
    const taken = captureLiveLabel(add([PARTIAL, PARTIAL]).session);
    const next = add([FAT_ONLY], taken.session);

    expect(taken.capture.values).toEqual({ fat: 6.4, carbs: 61 });
    expect(next.session.frames).toHaveLength(1);
    expect(next.session.framesRead).toBe(1);
  });

  it('hands out the same photo again while there is no clearer one', () => {
    const taken = captureLiveLabel(add([PARTIAL]).session);
    const again = captureLiveLabel(taken.session);

    expect(again.capture.photo).toBe(taken.capture.photo);
    expect(again.unusedUris).toEqual([]);
  });

  it('gives up the photo handed out before once a newer one is handed out', () => {
    const first = captureLiveLabel(add([PARTIAL]).session);
    const second = captureLiveLabel(
      addLiveLabelFrame(first.session, PARTIAL, photo('newer'), { onlyLabels: false }).session
    );

    expect(second.capture.photo?.uri).toBe('newer');
    expect(second.unusedUris).toEqual([first.capture.photo?.uri]);
  });

  it('counts nothing from a frame that is not a label when only labels are wanted', () => {
    const { session, unused } = add([NOT_A_LABEL], NEW_LIVE_LABEL_SESSION, true);

    expect(session.frames).toEqual([{ values: {}, looksLikeLabel: false }]);
    expect(unused).toEqual(['f0']);
  });

  it('forgets the reading and the lock on reset, so the same label locks again', () => {
    const locked = add([FULL, FULL]);
    const cleared = resetLiveLabel(
      addLiveLabelFrame(locked.session, FULL, photo('after'), { onlyLabels: false }).session
    );

    expect(cleared.unusedUris).toEqual(['after']);
    expect(cleared.session.frames).toEqual([]);
    expect(add([FULL, FULL], cleared.session).locked).toHaveLength(1);
  });
});
