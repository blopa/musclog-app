import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { APP_STORE_LOCALES, PLAY_LOCALES } = require('../google-play-phone-screenshots') as {
  APP_STORE_LOCALES: Record<string, string>;
  PLAY_LOCALES: Record<string, string>;
};
const { missingWork, plannedSteps } = require('../store-images-missing') as {
  missingWork: (
    root?: string,
    rerender?: string[]
  ) => {
    captures: Record<string, string[]>;
    syncIpad: boolean;
    renderPlay: string[];
    renderIphone: string[];
    banners: string[];
  };
  plannedSteps: (work: unknown, options?: { skipBuild?: boolean }) => string[][];
};

const CODES = Object.keys(PLAY_LOCALES);
const PLAY_TAGS = CODES.map((code) => PLAY_LOCALES[code]);

type Populate = {
  play?: boolean;
  iphone?: boolean;
  ipad?: boolean;
  captures?: boolean;
  banners?: boolean;
};

function png(dir: string, count: number) {
  fs.mkdirSync(dir, { recursive: true });
  for (let index = 1; index <= count; index += 1) {
    fs.writeFileSync(path.join(dir, `${String(index).padStart(2, '0')}.png`), '');
  }
}

/** Fills `root` with the files a finished run leaves behind, for the languages in `codes`. */
function populate(root: string, codes: string[], what: Populate = {}) {
  const all = { play: true, iphone: true, ipad: true, captures: true, banners: true, ...what };
  for (const code of codes) {
    const playTag = PLAY_LOCALES[code];
    const appleTag = APP_STORE_LOCALES[code];
    if (all.play) {
      png(path.join(root, 'android', 'play', 'metadata', playTag, 'images', 'phoneScreenshots'), 8);
    }
    if (all.iphone) {
      png(path.join(root, 'ios', 'appstore', 'screenshots', appleTag, 'iphone'), 8);
    }
    if (all.ipad) {
      png(path.join(root, 'ios', 'appstore', 'screenshots', appleTag, 'ipad'), 4);
    }
    if (all.captures) {
      png(path.join(root, 'screenshots', 'google-play', 'phone', playTag), 8);
      png(path.join(root, 'screenshots', 'app-store-listing', 'iphone', playTag), 8);
      png(path.join(root, 'screenshots', 'app-store-listing', 'ipad', playTag), 4);
    }
    if (all.banners) {
      png(path.join(root, 'android', 'play', 'metadata', playTag, 'images'), 0);
      fs.writeFileSync(
        path.join(root, 'android', 'play', 'metadata', playTag, 'images', 'featureGraphic.png'),
        ''
      );
    }
  }
}

describe('store-images-missing', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'store-images-missing-'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('asks for everything in an empty root', () => {
    const work = missingWork(root);
    expect(work.renderPlay).toEqual(expect.arrayContaining(CODES));
    expect(work.renderPlay).toHaveLength(CODES.length);
    expect(work.renderIphone).toEqual(expect.arrayContaining(CODES));
    expect(work.renderIphone).toHaveLength(CODES.length);
    expect(work.captures.ipad).toEqual(expect.arrayContaining(PLAY_TAGS));
    expect(work.captures.ipad).toHaveLength(PLAY_TAGS.length);
    expect(work.syncIpad).toBe(true);
    expect(work.banners).toHaveLength(CODES.length);
  });

  it('plans nothing when every image and capture exists', () => {
    populate(root, CODES);
    expect(plannedSteps(missingWork(root))).toEqual([]);
  });

  it('renders only the requested language when it is asked to rerender', () => {
    populate(root, CODES);
    const work = missingWork(root, ['ru']);
    expect(work.renderPlay).toEqual(['ru']);
    expect(work.renderIphone).toEqual(['ru']);
    expect(work.captures).toEqual({ playPhone: [], iphone: [], ipad: [] });
    expect(plannedSteps(work)).toEqual([
      ['screenshots:google-play-phone:render', '--', '--locales', 'ru'],
      ['screenshots:app-store-iphone:render', '--', '--locales', 'ru'],
    ]);
  });

  it('renders only the iPhone store images when just those are missing', () => {
    populate(root, CODES);
    fs.rmSync(path.join(root, 'ios', 'appstore', 'screenshots', 'de-DE', 'iphone'), {
      recursive: true,
    });
    const work = missingWork(root);
    expect(work.renderPlay).toEqual([]);
    expect(work.renderIphone).toEqual(['de-DE']);
    expect(plannedSteps(work)).toEqual([
      ['screenshots:app-store-iphone:render', '--', '--locales', 'de-DE'],
    ]);
  });

  it('captures, renders and does not build again when the iPhone captures are missing too', () => {
    populate(root, CODES);
    fs.rmSync(path.join(root, 'ios', 'appstore', 'screenshots', 'de-DE', 'iphone'), {
      recursive: true,
    });
    fs.rmSync(path.join(root, 'screenshots', 'app-store-listing', 'iphone', 'de-DE'), {
      recursive: true,
    });
    const work = missingWork(root);
    const steps = plannedSteps(work);
    expect(steps).toEqual([
      ['screenshots:build'],
      ['screenshots:app-store-iphone:capture', '--', '-g', 'screens in (de-DE)'],
      ['screenshots:app-store-iphone:render', '--', '--locales', 'de-DE'],
    ]);
    expect(plannedSteps(work, { skipBuild: true })).toEqual(steps.slice(1));
  });
});
