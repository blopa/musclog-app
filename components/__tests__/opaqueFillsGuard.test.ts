import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { themeColorsById } from 'platework/theme/tokens';

const root = join(__dirname, '..', '..');

const TINT_CLASS = /(?<![\w:-])bg-(accent|status|ink|bg|tint)(-[a-zA-Z]+)*\/\d+/g;
const INK_WASH = /background\.ink(2|3|5)\b/;

const PRESS = 'press feedback, gone as soon as the finger lifts';

// Translucency a file may keep, and why nothing can show through it.
const THIN_LINES: Record<string, [number, string]> = {
  'components/AvatarSelector.tsx': [1, 'a one-pixel divider'],
  'components/progress/WeeklyMuscleSetsCard.tsx': [2, 'a bar track inside a card'],
  'components/workoutImport/ImportOutcomeViews.tsx': [1, 'a bar track'],
};
const INK_WASHES: Record<string, [number, string]> = {
  'node_modules/platework/src/flat/FlatButton.tsx': [1, PRESS],
  'node_modules/platework/src/flat/FlatListAddButton.tsx': [1, PRESS],
};

const INLINE_ALPHA_FILL = /backgroundColor\b[^,;}]*?addOpacityToHex\(/g;
const ALPHA_FILLS: Record<string, [number, string]> = {
  'components/cards/FoodSearchItemCard.tsx': [1, 'grade colour comes from data, on an opaque card'],
  'node_modules/platework/src/flat/FlatNavBarCenterButton.tsx': [
    1,
    'round button floating over the screen',
  ],
  'components/workout/session/WorkoutVoiceControl.tsx': [
    1,
    'round button floating over the screen',
  ],
};

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = relative(root, full).replace(/\\/g, '/');
    if (
      ['__tests__', 'node_modules'].includes(name) ||
      ['app/app/test', 'app/(website)', 'components/website'].includes(rel)
    ) {
      continue;
    }

    if (statSync(full).isDirectory()) {
      sourceFiles(full, out);
    } else if (/\.tsx?$/.test(name)) {
      out.push(full);
    }
  }

  return out;
}

const files = ['app', 'components', 'hooks', 'utils', 'node_modules/platework/src'].flatMap((dir) =>
  sourceFiles(join(root, dir)).map((file) => ({
    file: relative(root, file).replace(/\\/g, '/'),
    lines: readFileSync(file, 'utf8').split('\n'),
  }))
);

function counted(match: (line: string) => number) {
  return files
    .map(
      ({ file, lines }) => [file, lines.reduce((total, line) => total + match(line), 0)] as const
    )
    .filter(([, count]) => count > 0);
}

describe('a filled box is never see-through', () => {
  it('draws every theme tint as an opaque colour', () => {
    const translucent = Object.entries(themeColorsById).flatMap(([themeId, colors]) => {
      const { tint, status, background, avatarBg } = colors;
      const tints: Record<string, string> = {
        ...Object.fromEntries(Object.entries(tint).map(([name, value]) => [`tint.${name}`, value])),
        ...(status.neutralWash ? { 'status.neutralWash': status.neutralWash } : {}),
        'background.raised50': background.raised50,
        ...Object.fromEntries(
          Object.entries(avatarBg).map(([name, value]) => [`avatarBg.${name}`, value])
        ),
      };

      return Object.entries(tints)
        .filter(([, value]) => !/^#[0-9a-f]{6}$/i.test(String(value)))
        .map(([name]) => `${themeId} ${name}`);
    });

    expect(translucent).toEqual([]);
  });

  it('fills no box through a Tailwind opacity modifier: use bg-tint-* or an opaque surface', () => {
    const offenders = counted((line) => line.match(TINT_CLASS)?.length ?? 0).filter(
      ([file, count]) => count !== THIN_LINES[file]?.[0]
    );

    expect(offenders).toEqual([]);
  });

  it('fills no box with an inline see-through colour', () => {
    const offenders = files
      .map(
        ({ file, lines }) => [file, lines.join('\n').match(INLINE_ALPHA_FILL)?.length ?? 0] as const
      )
      .filter(([file, count]) => count !== (ALPHA_FILLS[file]?.[0] ?? 0));

    expect(offenders).toEqual([]);
  });

  it('fills no box with a faint ink wash: use background.tint', () => {
    const offenders = counted((line) =>
      INK_WASH.test(line) && !/border\w*Color/.test(line) ? 1 : 0
    ).filter(([file, count]) => count !== INK_WASHES[file]?.[0]);

    expect(offenders).toEqual([]);
  });
});
