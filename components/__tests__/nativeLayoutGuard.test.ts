import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import * as ts from 'typescript';

const root = join(__dirname, '..', '..');

// Yoga, unlike a browser, does not treat a percentage height inside a box with no set height as
// "auto": such a card grew to 22,000pt on a phone. A `flex-1` child of a hugging column gets no
// height at all. The web build shows neither.
const PERCENT_HEIGHT =
  /(^|[\s"'`{:])h-(full|\[\d+(\.\d+)?%\]|\d+\/\d+)(?![\w-])|\bheight:[^,}]*?['"`}]?%/;
const SET_HEIGHT =
  /(^|[\s"'`{:])(h-(\d+(\.5)?|px|\[\d+(px)?\]|screen)|size-\d+|aspect-[\w[]|inset-0|inset-y-0)(?![\w/-])|\bheight:\s*(?![\s'"`])|[{,]\s*height\s*[,}]|absoluteFill/;
const GROWER = /(^|[\s"'`{])flex-1(?![\w-])|\bflex:\s*[1-9]/;
const ROW = /(^|[\s"'`{])flex-row(?![\w-])|flexDirection:\s*['"]row/;
const CARDS = new Set([
  'GenericCard',
  'SkinBox',
  'SkinPressable',
  'SkinSurface',
  'SkinCard',
  'SkinReadout',
]);

type Known = Record<string, [number, string]>;

const PERCENT_HEIGHTS_SIZED_ELSEWHERE: Known = {
  'components/cards/FoodItemCard.tsx': [2, 'photo filling its thumbnail tile'],
  'components/cards/FoodSearchItemCard.tsx': [3, 'picture filling its fixed tile'],
  'components/cards/MealItemCard.tsx': [1, 'photo filling a PHOTO_SIZE box'],
  'components/modals/CoachModal.tsx': [1, 'attached photo filling its 80pt tile'],
  'components/modals/UserMenuModal.tsx': [3, 'avatar filling its fixed circle'],
  'node_modules/platework/src/skin/PlatedOptionRow.tsx': [1, 'photo filling its fixed tile'],
  'node_modules/platework/src/skin/Sticker.tsx': [2, 'photo filling a sticker of set size'],
  'node_modules/platework/src/components/ProgressBar.tsx': [
    1,
    'animated fill inside either fixed-height progress track',
  ],
};

const GROWERS_IN_HUGGING_CARDS: Known = {
  'components/NutritionGoalsBody.tsx': [2, 'date pickers, not yet checked on a phone'],
};

// Android's native fitter changes glyph size based on the measured height. Don't use it in
// content-sized rows; measuring that same text to find the height can feed back into the fitter.
const NATIVE_FITS_IN_BOUNDED_HEROES: Known = {
  'components/workout/session/GuidedExerciseView.tsx': [
    1,
    'the two-line title sits in an image hero with a fixed outer height and explicit line height',
  ],
};

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (['__tests__', 'node_modules', 'website', '(website)'].includes(name)) {
      continue;
    }

    if (statSync(full).isDirectory()) {
      sourceFiles(full, out);
    } else if (name.endsWith('.tsx') && !name.endsWith('.web.tsx')) {
      out.push(full);
    }
  }

  return out;
}

type Parent = { sized: boolean; row: boolean; inHuggingCard: boolean };

function scan(file: string, source: string) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found = { percentHeights: 0, growers: 0, nativeTextFits: 0 };

  const visit = (node: ts.Node, parent: Parent) => {
    let next = parent;
    const opening = ts.isJsxElement(node)
      ? node.openingElement
      : ts.isJsxSelfClosingElement(node)
        ? node
        : null;

    if (opening && opening.tagName.getText(sf) !== 'Fragment') {
      found.nativeTextFits += opening.attributes.properties.filter(
        (attr) => ts.isJsxAttribute(attr) && attr.name.getText(sf) === 'adjustsFontSizeToFit'
      ).length;
      const text = opening.attributes.properties
        .filter(
          (attr) =>
            ts.isJsxAttribute(attr) &&
            /^(className|style|containerStyle|faceStyle|faceClassName|fill)$/.test(
              attr.name.getText(sf)
            )
        )
        .map((attr) => attr.getText(sf))
        .join(' ');
      const percent = PERCENT_HEIGHT.test(text);
      const grows = GROWER.test(text);
      const sized = SET_HEIGHT.test(text) || (percent && parent.sized);
      const isCard = CARDS.has(opening.tagName.getText(sf));

      found.percentHeights += percent && !parent.sized ? 1 : 0;
      found.growers += grows && !parent.row && parent.inHuggingCard ? 1 : 0;

      next = {
        sized,
        row: ROW.test(text),
        inHuggingCard: isCard
          ? !(sized || grows || /(^|\s)fill(\s|=|$)/.test(text))
          : parent.inHuggingCard && !sized,
      };
    }

    ts.forEachChild(node, (child) => visit(child, next));
  };
  visit(sf, { sized: false, row: false, inHuggingCard: false });

  return found;
}

describe('layouts that only break on a phone', () => {
  const scans = ['app', 'components', 'node_modules/platework/src']
    .flatMap((dir) => sourceFiles(join(root, dir)))
    .map((file) => ({
      file: relative(root, file).replace(/\\/g, '/'),
      ...scan(file, readFileSync(file, 'utf8')),
    }));

  const counts = (key: keyof ReturnType<typeof scan>) =>
    Object.fromEntries(
      scans.filter((result) => result[key]).map((result) => [result.file, result[key]])
    );
  const expected = (known: Known) =>
    Object.fromEntries(Object.entries(known).map(([file, [count]]) => [file, count]));

  it('gives a percentage height only to something inside a box of set height', () => {
    expect(counts('percentHeights')).toEqual(expected(PERCENT_HEIGHTS_SIZED_ELSEWHERE));
  });

  it('puts no flex-1 child in the column of a card that hugs its content', () => {
    expect(counts('growers')).toEqual(expected(GROWERS_IN_HUGGING_CARDS));
  });

  it('never introduces Android height-driven text auto-fit into content-sized boxes', () => {
    expect(counts('nativeTextFits')).toEqual(expected(NATIVE_FITS_IN_BOUNDED_HEROES));
  });

  it('catches both triggers in an inset readout whose own height comes from its content', () => {
    expect(
      scan(
        'a.tsx',
        `<SkinReadout><View className="flex-1">
          <Text adjustsFontSizeToFit numberOfLines={1}>2,659</Text>
        </View></SkinReadout>`
      )
    ).toEqual({ percentHeights: 0, growers: 1, nativeTextFits: 1 });
  });

  it('catches the empty day summary card as it shipped', () => {
    expect(
      scan(
        'a.tsx',
        `<GenericCard variant="hero">
          <View className="relative z-10 flex h-full flex-col gap-4 p-5">
            <View className="flex flex-1 flex-col items-center justify-center" />
          </View>
        </GenericCard>`
      )
    ).toEqual({ percentHeights: 1, growers: 1, nativeTextFits: 0 });
  });
});
