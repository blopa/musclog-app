import fs from 'node:fs';
import path from 'node:path';

const {
  APP_STORE_DESIGN,
  APP_STORE_LOCALES,
  DESIGN,
  OUTPUT_WIDTH,
  PLAY_LOCALES,
  SCREEN_SHAPES,
  TARGETS,
  deinlineProject,
  designLocales,
  designProblems,
  inlineDesign,
  listingPathFor,
  projectForLocale,
  resolveOsgCommand,
  screenPadding,
} = require('../google-play-phone-screenshots') as {
  APP_STORE_DESIGN: string;
  APP_STORE_LOCALES: Record<string, string>;
  DESIGN: string;
  OUTPUT_WIDTH: number;
  PLAY_LOCALES: Record<string, string>;
  SCREEN_SHAPES: Record<string, Shape>;
  TARGETS: Record<string, Target>;
  deinlineProject: (
    project: Design,
    refsByHash: Map<string, string>
  ) => { design: Design; embedded: number };
  designLocales: (design: Design) => string[];
  designProblems: (design: Design, target?: Target) => string[];
  inlineDesign: (design: Design) => Promise<{ project: Design; refsByHash: Map<string, string> }>;
  listingPathFor: (
    filename: string,
    locale: string,
    target?: Target,
    design?: Design | null
  ) => string | null;
  projectForLocale: (design: Design, locale: string) => Design;
  resolveOsgCommand: (
    dir: string,
    version: string,
    exists?: (file: string) => boolean
  ) => { command: string; args: string[]; source: string };
  screenPadding: (
    width: number,
    height: number,
    shape: Shape
  ) => { top: number; bottom: number; left: number; right: number };
};

type Shape = { width: number; height: number; cameraBottom: number };

type Target = {
  label: string;
  isManaged: (name: string) => boolean;
};

type Element = {
  id: string;
  type: string;
  content?: string;
  fontSize?: number;
  deviceType?: string;
  screenshotSrc?: string;
  position?: { x: number; y: number };
  size?: { width: number; height: number };
};

type Board = {
  size: { width: number; height: number };
  backgroundImage?: string;
  backgroundImageApply?: string;
  elements: Element[];
  localized: Record<string, Record<string, Record<string, unknown>>>;
  localization: { baseLocale: string; locales: Array<{ code: string; autoFont?: boolean }> };
  [key: string]: unknown;
};

type Design = {
  fonts: Array<{ id: string; family: string }>;
  projectData: Board[];
  fontData?: unknown;
  [key: string]: unknown;
};

const METADATA_DIR = path.join(__dirname, '..', '..', 'android', 'play', 'metadata');

function loadCommitted(): Design {
  return JSON.parse(fs.readFileSync(DESIGN, 'utf8')) as Design;
}

describe('google-play-phone-screenshots composer', () => {
  const committed = loadCommitted();
  const clone = () => structuredClone(committed);

  it('accepts the committed design', () => {
    expect(designProblems(committed)).toEqual([]);
  });

  it('covers every Play listing locale and every bundled app language', () => {
    const mapped = designLocales(committed)
      .map((locale) => PLAY_LOCALES[locale])
      .sort();
    const listing = fs
      .readdirSync(METADATA_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(mapped).toEqual(listing);

    const bundled = fs
      .readdirSync(path.join(__dirname, '..', '..', 'lang', 'locales'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => {
        const [language, region] = entry.name.split('-');
        return `${language}-${region.toUpperCase()}`;
      })
      .sort();
    expect(mapped).toEqual(bundled);
  });

  it('points each language at its own Play capture folder', () => {
    const [base, ...others] = designLocales(committed);
    for (const board of committed.projectData) {
      const phone = board.elements.find((element) => element.type === 'device');
      expect(phone?.screenshotSrc).toMatch(
        new RegExp(`^musclog:google-play/phone/${PLAY_LOCALES[base]}/`)
      );
      for (const locale of others) {
        expect(board.localized[locale].phone.screenshotSrc).toMatch(
          new RegExp(`^musclog:google-play/phone/${PLAY_LOCALES[locale]}/`)
        );
      }
    }
  });

  it('spans one shared backdrop across every board', () => {
    for (const board of committed.projectData) {
      expect(board.backgroundImage).toBe('musclog:google-play/phone-background.svg');
      expect(board.backgroundImageApply).toBe('span');
    }
  });

  describe('rejects broken designs', () => {
    it('rejects more than the 8 Play screenshots', () => {
      const copy = clone();
      copy.projectData.push(structuredClone(copy.projectData[0]));
      expect(designProblems(copy)).toEqual(
        expect.arrayContaining([expect.stringContaining('at most 8')])
      );
    });

    it('rejects a board narrower than the output width', () => {
      const copy = clone();
      copy.projectData[0].size = { width: 800, height: 1422 };
      expect(designProblems(copy)).toEqual(
        expect.arrayContaining([expect.stringContaining(`at least ${OUTPUT_WIDTH} px wide`)])
      );
    });

    it('rejects a 1:3 aspect ratio', () => {
      const copy = clone();
      copy.projectData[0].size = { width: 2160, height: 6480 };
      expect(designProblems(copy)).toEqual(
        expect.arrayContaining([
          expect.stringContaining("breaks Play's phone screenshot size rules"),
        ])
      );
    });

    it('rejects a language with no Play locale', () => {
      const copy = clone();
      for (const board of copy.projectData) {
        board.localization.locales.push({ code: 'ja' });
      }

      expect(designProblems(copy)).toEqual(
        expect.arrayContaining([expect.stringContaining('language "ja" has no Play locale')])
      );
    });

    it('rejects a board missing a localized text', () => {
      const copy = clone();
      delete copy.projectData[0].localized['ru'].headline.content;
      expect(designProblems(copy)).toEqual(
        expect.arrayContaining([expect.stringContaining('artboard 1: "headline" has no "ru" text')])
      );
    });

    it('rejects a board missing a localized capture', () => {
      const copy = clone();
      delete copy.projectData[2].localized['es-ES'].phone.screenshotSrc;
      expect(designProblems(copy)).toEqual(
        expect.arrayContaining([
          expect.stringContaining('artboard 3: phone "phone" has no "es-ES" capture'),
        ])
      );
    });

    it('rejects a reference to a file that does not exist', () => {
      const copy = clone();
      const ref = 'musclog:google-play/phone/en-US/does-not-exist.png';
      copy.projectData[0].elements.find((element) => element.type === 'device')!.screenshotSrc =
        ref;
      expect(designProblems(copy)).toEqual(
        expect.arrayContaining([expect.stringContaining(`  ${ref}`)])
      );
    });

    it('rejects references outside screenshots/', () => {
      const copy = clone();
      const ref = 'musclog:../package.json';
      copy.projectData[0].elements.find((element) => element.type === 'device')!.screenshotSrc =
        ref;
      const problems = designProblems(copy);
      expect(problems).toEqual(
        expect.arrayContaining([expect.stringContaining('shows no capture')])
      );
      expect(problems).toEqual(expect.arrayContaining([expect.stringContaining(`  ${ref}`)]));
    });

    it('rejects a font with no source', () => {
      const copy = clone();
      copy.fonts[0].family = 'Comic Sans';
      expect(designProblems(copy)).toEqual(
        expect.arrayContaining([
          expect.stringContaining('font "Comic Sans" has no source in FONT_SOURCES'),
        ])
      );
    });
  });

  describe('screenPadding', () => {
    const shape = SCREEN_SHAPES['pixel-10-pro'];

    it('gives the capture the screen proportions with a camera band on top', () => {
      const pad = screenPadding(1080, 2340, shape);
      const width = 1080 + pad.left + pad.right;
      const height = 2340 + pad.top + pad.bottom;
      expect(Math.abs(width - height * (shape.width / shape.height))).toBeLessThanOrEqual(1);
      expect(pad.top).toBeGreaterThanOrEqual(Math.floor(shape.cameraBottom * height));
      expect(pad.top / height).toBeGreaterThanOrEqual(shape.cameraBottom - 1e-9);
    });

    it('grows the bottom, not the sides, for a capture wider than the screen', () => {
      const pad = screenPadding(1500, 2340, shape);
      expect(pad.left).toBe(0);
      expect(pad.right).toBe(0);
      expect(pad.bottom).toBeGreaterThan(0);
      const width = 1500;
      const height = 2340 + pad.top + pad.bottom;
      expect(Math.abs(width - height * (shape.width / shape.height))).toBeLessThanOrEqual(1);
    });
  });

  describe('listingPathFor', () => {
    it('maps a render output to the numbered listing file', () => {
      const target = listingPathFor('03_Food_details_Android_2160x3840.png', 'ru');
      expect(
        target?.endsWith(path.join('android/play/metadata/ru-RU/images/phoneScreenshots/03.png'))
      ).toBe(true);
    });

    it('returns null for an unknown name or locale', () => {
      expect(listingPathFor('food.png', 'ru')).toBeNull();
      expect(listingPathFor('03_Food.jpg', 'ru')).toBeNull();
      expect(listingPathFor('03_Food_2160x3840.png', 'de')).toBeNull();
    });
  });

  describe('resolveOsgCommand', () => {
    it('uses the built checkout when it has a CLI', () => {
      const cli = path.join('/work/osg', 'cli', 'dist', 'cli.js');
      const result = resolveOsgCommand('/work/osg', '1.0.8', (file) => file === cli);
      expect(result.command).toBe(process.execPath);
      expect(result.args).toEqual([cli]);
    });

    it('falls back to the published package through npx', () => {
      const result = resolveOsgCommand('/work/osg', '1.0.8', () => false);
      expect(result.command).toMatch(/^npx(\.cmd)?$/);
      expect(result.args).toEqual(['-y', 'open-screenshot-generator@1.0.8']);
      expect(result.source).toContain('/work/osg');
    });
  });

  describe('projectForLocale', () => {
    it('renders a language as the only one, with its own text and capture', () => {
      const project = projectForLocale(committed, 'ru');
      for (const [index, board] of project.projectData.entries()) {
        const source = committed.projectData[index];
        expect(board.localization).toEqual({ baseLocale: 'ru', locales: [] });
        expect(board).not.toHaveProperty('localized');
        const headline = board.elements.find((element) => element.id === 'headline');
        expect(headline?.content).toBe(source.localized.ru.headline.content);
        const phone = board.elements.find((element) => element.type === 'device');
        expect(phone?.screenshotSrc).toBe(source.localized.ru.phone.screenshotSrc);
      }
    });

    it('leaves the base language as authored', () => {
      const project = projectForLocale(committed, 'en-US');
      expect(project.projectData.map((board) => board.elements)).toEqual(
        committed.projectData.map((board) => board.elements)
      );
    });

    it('applies a detached property only when the override detaches it, and drops hidden ones', () => {
      const copy = clone();
      const overrides = copy.projectData[0].localized['es-ES'];
      overrides.headline.fontSize = 30;
      overrides.subheadline = { ...overrides.subheadline, fontSize: 20, detached: ['fontSize'] };
      overrides.phone.hidden = true;
      const [board] = projectForLocale(copy, 'es-ES').projectData;
      const byId = (id: string) => board.elements.find((element) => element.id === id);
      expect(byId('headline')?.fontSize).toBe(45);
      expect(byId('subheadline')?.fontSize).toBe(20);
      expect(byId('phone')).toBeUndefined();
    });
  });

  describe('App Store iPhone design', () => {
    const appStore = JSON.parse(fs.readFileSync(APP_STORE_DESIGN, 'utf8')) as Design;
    const BASE = designLocales(committed)[0];
    const captionOf = (board: Board, id: string, locale: string) =>
      locale === BASE
        ? board.elements.find((element) => element.id === id)?.content
        : (board.localized[locale]?.[id] as { content?: string } | undefined)?.content;
    const localesOf = (design: Design) => designLocales(design);

    // The captures are working files written by `npm run screenshots:app-store-iphone:capture`, so
    // the structural check does not depend on them; the next test does, and runs only when they exist.
    const isMissingCaptures = (problem: string) => problem.startsWith('missing files');
    const capturesPresent = !designProblems(appStore, TARGETS.appstore).some(isMissingCaptures);

    it('accepts the committed App Store design', () => {
      expect(
        designProblems(appStore, TARGETS.appstore).filter((problem) => !isMissingCaptures(problem))
      ).toEqual([]);
    });

    (capturesPresent ? it : it.skip)('has a capture for every screen in every language', () => {
      expect(designProblems(appStore, TARGETS.appstore)).toEqual([]);
    });

    it('uses the iPhone 17 Pro Max device and shape for every device element', () => {
      expect(SCREEN_SHAPES['iphone-17-pro-max']).toBeDefined();
      for (const board of appStore.projectData) {
        const devices = board.elements.filter((element) => element.type === 'device');
        expect(devices.length).toBeGreaterThan(0);
        for (const device of devices) {
          expect(device.deviceType).toBe('iphone-17-pro-max');
        }
      }
    });

    it('renders every board at 1284x2778 (2568x5556 artboard)', () => {
      for (const board of appStore.projectData) {
        expect(board.size).toEqual({ width: 2568, height: 5556 });
      }
    });

    it('has the same eight artboards as the Play design', () => {
      expect(appStore.projectData.map((board) => board.name)).toEqual(
        committed.projectData.map((board) => board.name)
      );
      expect(appStore.projectData).toHaveLength(8);
    });

    it('carries the same headline and subheadline text in every language as the Play design', () => {
      expect(localesOf(appStore)).toEqual(localesOf(committed));
      for (const locale of localesOf(committed)) {
        committed.projectData.forEach((playBoard, index) => {
          const storeBoard = appStore.projectData[index];
          for (const id of ['headline', 'subheadline']) {
            expect(captionOf(storeBoard, id, locale)).toBe(captionOf(playBoard, id, locale));
          }
        });
      }
    });

    it('names no Android, Health Connect or Google Play in any artboard text', () => {
      const forbidden = /health connect|android|google play/i;
      expect(JSON.stringify(appStore.projectData)).not.toMatch(forbidden);
      expect(JSON.stringify(committed.projectData)).not.toMatch(forbidden);
    });

    it('rejects an App Store board of the wrong height as not IPHONE_65', () => {
      const copy = structuredClone(appStore);
      copy.projectData[0].size = { width: 2568, height: 5000 };
      expect(designProblems(copy, TARGETS.appstore)).toEqual(
        expect.arrayContaining([expect.stringContaining('IPHONE_65')])
      );
    });

    it('maps App Store captures to the per-locale iphone folder with the board slug', () => {
      expect(
        listingPathFor(
          '03_Food-details_2568x5556.png',
          'es-ES',
          TARGETS.appstore,
          appStore
        )?.endsWith(
          path.join('ios', 'appstore', 'screenshots', 'es-ES', 'iphone', '03-food-details.png')
        )
      ).toBe(true);
      expect(
        listingPathFor('03_Food-details_2568x5556.png', 'ru', TARGETS.appstore, appStore)?.endsWith(
          path.join('ios', 'appstore', 'screenshots', 'ru', 'iphone', '03-food-details.png')
        )
      ).toBe(true);
      expect(
        listingPathFor('03_Food-details_2568x5556.png', 'ja', TARGETS.appstore, appStore)
      ).toBeNull();
      expect(
        listingPathFor('03_Food-details_2568x5556.png', 'it', TARGETS.appstore, appStore)?.endsWith(
          path.join('ios', 'appstore', 'screenshots', 'it', 'iphone', '03-food-details.png')
        )
      ).toBe(true);
    });

    it('still maps Play renders to the numbered Play listing file by default', () => {
      expect(
        listingPathFor('01_Home_2160x3840.png', 'en-US')?.endsWith(
          path.join('android', 'play', 'metadata', 'en-US', 'images', 'phoneScreenshots', '01.png')
        )
      ).toBe(true);
    });

    it('lists every Play locale pair in the iPad sync script', () => {
      const pkg = JSON.parse(
        fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8')
      ) as { scripts: Record<string, string> };
      const match = /for pair in (.*?); do/.exec(pkg.scripts['screenshots:app-store-ipad:sync']);
      expect(match).not.toBeNull();
      const pairs = match![1].split(' ').sort();
      const expected = Object.keys(PLAY_LOCALES)
        .map((code) => `${PLAY_LOCALES[code]}:${APP_STORE_LOCALES[code]}`)
        .sort();
      expect(pairs).toEqual(expected);
    });

    it('keeps the headline box tall enough for two lines of text', () => {
      // A shorter box cuts off the descenders of a two-line headline.
      const headlines = (design: Design) =>
        design.projectData.map((board) =>
          board.elements.find((element) => element.id === 'headline')
        );
      for (const headline of headlines(committed)) {
        expect(headline?.position?.y).toBe(146);
        expect(headline?.size?.height).toBe(388);
      }
      const appStore = JSON.parse(fs.readFileSync(APP_STORE_DESIGN, 'utf8')) as Design;
      for (const headline of headlines(appStore)) {
        expect(headline?.position?.y).toBe(294);
        expect(headline?.size?.height).toBe(460);
      }
    });

    it('manages only the target-specific file names', () => {
      expect(TARGETS.appstore.isManaged('01-home.png')).toBe(true);
      expect(TARGETS.appstore.isManaged('notes.txt')).toBe(false);
      expect(TARGETS.play.isManaged('01.png')).toBe(true);
      expect(TARGETS.play.isManaged('01-home.png')).toBe(false);
    });

    it('does not caption the Muscles board as strength levels', () => {
      const muscles = committed.projectData[5];
      expect(captionOf(muscles, 'headline', BASE)).not.toBe('How strong are you?');
    });
  });

  describe('inlining', () => {
    const oneBoard = () => {
      const copy = clone();
      copy.projectData = [copy.projectData[0]];
      return copy;
    };

    it('round-trips through the data URLs back to the committed form', async () => {
      const design = oneBoard();
      const { project, refsByHash } = await inlineDesign(design);
      expect(JSON.stringify(project.projectData)).not.toContain('musclog:');
      const phone = project.projectData[0].elements.find((element) => element.type === 'device');
      expect(phone?.screenshotSrc?.startsWith('data:image/png;base64,')).toBe(true);

      const result = deinlineProject(
        { ...project, fontData: { 'manrope-800': 'AAAA' } },
        refsByHash
      );
      expect(result.design.projectData).toEqual(design.projectData);
      expect(result.embedded).toBe(0);
      expect(result.design).not.toHaveProperty('fontData');
    }, 60000);

    it('keeps an image added by hand and counts it as embedded', async () => {
      const { project, refsByHash } = await inlineDesign(oneBoard());
      const handMade = 'data:image/png;base64,AAAA';
      project.projectData[0].extra = handMade;
      const result = deinlineProject(project, refsByHash);
      expect(result.design.projectData[0].extra).toBe(handMade);
      expect(result.embedded).toBe(1);
    }, 60000);
  });
});
