import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const root = join(__dirname, '..', '..');

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = relative(root, full).replace(/\\/g, '/');
    if (
      rel === 'components/website' ||
      rel === 'app/(website)' ||
      rel === 'app/app/test' ||
      name === '__tests__' ||
      name === 'node_modules'
    ) {
      continue;
    }

    if (statSync(full).isDirectory()) {
      sourceFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(name)) {
      out.push(full);
    }
  }

  return out;
}

// The design system is a package: its source is held to the same rules as the app's.
const LIBRARY = 'node_modules/platework/src';
const appFiles = ['app', 'components', `${LIBRARY}/components`, `${LIBRARY}/skin`].flatMap((dir) =>
  sourceFiles(join(root, dir))
);

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function occurrences(pattern: RegExp): { file: string; count: number }[] {
  const hits: { file: string; count: number }[] = [];
  for (const file of appFiles) {
    const count = stripComments(readFileSync(file, 'utf8')).match(pattern)?.length ?? 0;
    if (count > 0) {
      hits.push({ file: relative(root, file).replace(/\\/g, '/'), count });
    }
  }

  return hits;
}

const GRADIENT_CTA_CEILING = 73;

const total = (hits: { count: number }[]) => hits.reduce((sum, hit) => sum + hit.count, 0);

const BUTTON_FACES = [
  `${LIBRARY}/flat/FlatButton.tsx`,
  `${LIBRARY}/flat/FlatButton.web.tsx`,
  `${LIBRARY}/components/SkinButton.tsx`,
];

describe('Phase 1: buttons and shape', () => {
  it('has no colored glow shadows', () => {
    expect(occurrences(/shadows\.(accentGlow|accentGlowLarge|roseGlow)\b/)).toEqual([]);
  });

  it('casts no colored shadow, whichever way it is spelled', () => {
    expect(
      occurrences(
        /\bshadowColor\s*:[ \t]*(?![ \t]|theme\.colors\.(shadow|text\.onAccent)\b)[^,\n]+/g
      )
    ).toEqual([]);
    expect(
      occurrences(
        /\bshadow-(accent|brand|status|purple|emerald|rose|indigo|teal|green|blue|red|orange|yellow|pink)[\w-]*/g
      )
    ).toEqual([]);
    expect(occurrences(/boxShadow\s*:\s*`[^`]*\$\{(?!theme\.colors\.background\.scrim)/g)).toEqual(
      []
    );
  });

  it('does not define the glow shadows in the theme either', () => {
    for (const file of ['theme.ts', `${LIBRARY}/theme/createTheme.ts`]) {
      expect(readFileSync(join(root, file), 'utf8')).not.toMatch(
        /\b(accentGlow|accentGlowLarge|roseGlow)\b/
      );
    }
  });

  it.each(BUTTON_FACES)('%s sets no letter-spacing on its label', (path) => {
    const source = stripComments(readFileSync(join(root, path), 'utf8'));
    expect(source).not.toMatch(/\btracking-/);
    expect(source).not.toMatch(/letterSpacing\s*:\s*['"]/);
  });

  it.each(BUTTON_FACES)('%s fills every variant flat, from the shared size table', (path) => {
    const source = stripComments(readFileSync(join(root, path), 'utf8'));
    expect(source).not.toMatch(/gradients\.(accent|cta|button)\b|linear-gradient|LinearGradient/);
    expect(source).not.toMatch(/borderRadius\[['"]2xl['"]\]|borderRadius\.xl\b/);
    expect(source).toMatch(/getButtonMetrics\(theme\)/);
  });

  it('keeps gradientCta, the one primary action per screen, from spreading', () => {
    expect(total(occurrences(/gradientCta/))).toBeLessThanOrEqual(GRADIENT_CTA_CEILING);
  });

  it('draws ActionButton on the control radius', () => {
    const source = stripComments(
      readFileSync(join(root, `${LIBRARY}/flat/FlatActionButton.tsx`), 'utf8')
    );
    expect(source).toMatch(/\brounded-control\b/);
  });
});

const LINEAR_GRADIENT_ALLOWLIST = [
  'components/SmartCameraFrame.tsx',
  'components/charts/ActivityHeatmap.tsx',
  'components/cards/ChatWorkoutCard.tsx',
  'components/cards/DetailedItemCard.tsx',
  'components/cards/FoodNutritionSectionCard.tsx',
  'components/modals/ExerciseGoalCreationModal.tsx',
  'components/modals/SmartCameraShell.tsx',
  'components/nutrition/FoodQuickActions.tsx',
  'components/modals/ViewExerciseModal.tsx',
  `${LIBRARY}/flat/FlatSlider.tsx`,
  'components/workout/session/ExerciseHeader.tsx',
  'components/workout/session/GuidedExerciseView.tsx',
];

describe('Phase 2: gradients and the indigo leak', () => {
  it('only allowlisted files draw a LinearGradient', () => {
    const offenders = occurrences(/from ['"]expo-linear-gradient['"]/)
      .map((hit) => hit.file)
      .filter((file) => !LINEAR_GRADIENT_ALLOWLIST.includes(file));
    expect(offenders).toEqual([]);
  });

  it('only uses the chip scroller gradient as a non-interactive overflow cue', () => {
    const scroller = stripComments(
      readFileSync(join(root, LIBRARY, 'components/ChipScroller.tsx'), 'utf8')
    );
    expect(scroller.match(/<SurfaceFade\b/g)).toHaveLength(1);
    expect(scroller).toMatch(/\{hidesContentToTheRight\([^)]*\) \? \(\s*<SurfaceFade/);
    const start = scroller.indexOf('<SurfaceFade');
    const cue = scroller.slice(start, scroller.indexOf('/>', start));
    expect(cue).toContain('testID={fadeTestID}');
    expect(cue).toContain('color={surface}');

    const fade = stripComments(
      readFileSync(join(root, LIBRARY, 'components/SurfaceFade.tsx'), 'utf8')
    );
    expect(fade).toContain('<View pointerEvents="none"');
    expect(fade).toContain('{...DECORATIVE_SVG_PROPS}');
  });

  it('washes the hero card with the brand hue, never statusIndigo', () => {
    const tokens = readFileSync(join(root, 'node_modules/platework/theme/tokens.js'), 'utf8');
    const fill = tokens.match(/colorfulCardFill:[^\n]*/)?.[0] ?? '';
    expect(fill).toMatch(/brandPrimary/);
    expect(fill).not.toMatch(/statusIndigo/);
  });
});

const ICON_CHIP = /\bh-1[0-2] w-1[0-2]\b[^"'`\n]*\brounded-[\w/]+[^"'`\n]*\bbg-/g;
const ICON_CHIP_CEILING = 19;
const ICON_BG_COLOR_CEILING = 87;

describe('Phase 3: rows, menus and settings', () => {
  it('types iconBgColor on a menu item as never, so a leftover fails the build', () => {
    const menu = stripComments(readFileSync(join(root, 'components/BottomPopUpMenu.tsx'), 'utf8'));
    expect(menu.match(/iconBgColor/g)).toEqual(['iconBgColor']);
    expect(menu).toMatch(/iconBgColor\?: never;/);
  });

  it('keeps tinted icon backgrounds from spreading', () => {
    expect(total(occurrences(/\biconBgColor\b/g))).toBeLessThanOrEqual(ICON_BG_COLOR_CEILING);
  });

  it('does not wrap the menu list in a second padding (BottomPopUp already pads its content)', () => {
    const menu = stripComments(readFileSync(join(root, 'components/BottomPopUpMenu.tsx'), 'utf8'));
    expect(menu).not.toMatch(/className="p-6"/);
    expect(menu).toMatch(/<MenuList\b/);
    const list = stripComments(
      readFileSync(join(root, LIBRARY, 'components/MenuList.tsx'), 'utf8')
    );
    expect(list).not.toMatch(/className="p-6"/);
    expect(list).toMatch(/<ListGroup flush>/);
  });

  it.each([
    `${LIBRARY}/components/SettingsCard.tsx`,
    `${LIBRARY}/flat/FlatSettingsCard.tsx`,
    'components/ManagementItem.tsx',
    'components/TrackingMethodButton.tsx',
    'components/BottomPopUpMenu.tsx',
    `${LIBRARY}/components/MenuList.tsx`,
  ])('%s draws no tinted icon container', (path) => {
    const source = stripComments(readFileSync(join(root, path), 'utf8'));
    expect(source).not.toMatch(/iconDarker|iconDark\b|secondaryDark|LinearGradient/);
    expect(source).not.toMatch(ICON_CHIP);
  });

  it('keeps the tinted icon chip from spreading', () => {
    expect(total(occurrences(ICON_CHIP))).toBeLessThanOrEqual(ICON_CHIP_CEILING);
  });
});

const UPPERCASE_CEILING = 0;
const WIDE_TRACKING_CEILING = 0;
const ALL_CAPS_COPY_CEILING = 0;
const ACRONYMS = new Set([
  'FFMI',
  'TDEE',
  'USDA',
  'HIIT',
  'MUSCLOG',
  'AM',
  'PM',
  'YYYY',
  'MM',
  'DD',
]);

describe('Phase 4: labels and microtext', () => {
  it('keeps uppercase text from coming back', () => {
    expect(
      total(occurrences(/\buppercase\b|textTransform:\s*['"]uppercase['"]/g))
    ).toBeLessThanOrEqual(UPPERCASE_CEILING);
  });

  it('keeps wide letter-spacing from coming back', () => {
    expect(
      total(occurrences(/\btracking-(wide|wider|widest|\[[^\]]*\])(?=[\s"'`])/g))
    ).toBeLessThanOrEqual(WIDE_TRACKING_CEILING);
  });

  it.each([
    `${LIBRARY}/components/SectionLabel.tsx`,
    `${LIBRARY}/flat/FlatSectionLabel.tsx`,
    `${LIBRARY}/components/StatStrip.tsx`,
  ])('%s sets its label in sentence case without tracking', (path) => {
    const source = stripComments(readFileSync(join(root, path), 'utf8'));
    expect(source).not.toMatch(/\buppercase\b|\btracking-|letterSpacing/);
  });

  it('does not write en-us copy in capitals', () => {
    const dir = join(root, 'lang/locales/en-us');
    const caps: string[] = [];
    const walk = (node: unknown, key: string) => {
      if (typeof node === 'string') {
        const letters = node.replace(/[^A-Za-z]/g, '');
        const words = node.match(/[A-Za-z]+/g) ?? [];
        const shouting = words.some((word) => !ACRONYMS.has(word));
        if (letters.length >= 4 && letters === letters.toUpperCase() && shouting) {
          caps.push(`${key} = ${node}`);
        }
      } else if (node && typeof node === 'object') {
        for (const [child, value] of Object.entries(node)) {
          walk(value, key ? `${key}.${child}` : child);
        }
      }
    };
    for (const name of readdirSync(dir)) {
      if (name.endsWith('.json') && name !== 'website.json') {
        walk(JSON.parse(readFileSync(join(dir, name), 'utf8')), '');
      }
    }
    expect(caps.length).toBeLessThanOrEqual(ALL_CAPS_COPY_CEILING);
  });
});

const localeDir = (locale: string) => join(root, 'lang/locales', locale);

function localeStrings(locale: string): [string, string][] {
  const out: [string, string][] = [];
  const walk = (node: unknown, key: string) => {
    if (typeof node === 'string') {
      out.push([key, node]);
    } else if (node && typeof node === 'object') {
      for (const [child, value] of Object.entries(node)) {
        walk(value, key.endsWith(':') ? `${key}${child}` : `${key}.${child}`);
      }
    }
  };
  for (const name of readdirSync(localeDir(locale))) {
    if (name.endsWith('.json') && name !== 'website.json') {
      walk(JSON.parse(readFileSync(join(localeDir(locale), name), 'utf8')), `${name}:`);
    }
  }

  return out;
}

const LOCALES = ['en-us', 'es-es', 'nl-nl', 'pt-br', 'ru-ru'];

describe('Phase 5: Home and the hero surfaces', () => {
  it.each([`${LIBRARY}/components/ActionButton.tsx`, `${LIBRARY}/flat/FlatActionButton.tsx`])(
    '%s draws the home action tile without a watermark or a tinted icon circle',
    (path) => {
      const source = stripComments(readFileSync(join(root, path), 'utf8'));
      expect(source).not.toMatch(/\babsolute\b|position:\s*['"]absolute['"]/);
      expect(source).not.toMatch(/iconSize\.background|iconBgColor|rounded-full/);
    }
  );

  it('opens Home on the date, not a greeting or the version string', () => {
    for (const file of [
      'app/app/(tabs)/index.tsx',
      'components/home/useHomeShell.tsx',
      'components/home/HomeHeader.tsx',
      'components/home/HomeBody.tsx',
    ]) {
      const home = stripComments(readFileSync(join(root, file), 'utf8'));
      expect(home).not.toMatch(/home\.greeting|getTimeBasedGreeting|packageJson/);
    }
    for (const locale of LOCALES) {
      const keys = localeStrings(locale).map(([key]) => key);
      expect(keys.filter((key) => key.startsWith('home.json:home.greeting'))).toEqual([]);
    }
  });

  it('shows the compact Weekly Review card on Home only while a review is waiting', () => {
    const body = stripComments(readFileSync(join(root, 'components/home/HomeBody.tsx'), 'utf8'));
    expect(body).toMatch(/<WeeklyReviewCard compact quietUntilReady \/>/);
  });

  it('states each daily-summary figure once: no percentage beside a bar that already shows it', () => {
    const card = stripComments(
      readFileSync(join(root, 'components/cards/DailySummaryCard/DailySummaryCard.tsx'), 'utf8')
    );
    expect(card).not.toMatch(/Math\.round\((calorieProgress|macro\.progress)\)\)\}%/);
    const body = stripComments(readFileSync(join(root, 'components/home/HomeBody.tsx'), 'utf8'));
    expect(body).toMatch(/cardShowsEaten=\{sections\.footerCardShowsEaten\}/);
  });

  it('keeps the waiting Weekly Review loud: accent border, tinted fill, icon chip and badge', () => {
    const card = stripComments(readFileSync(join(root, 'components/WeeklyReviewCard.tsx'), 'utf8'));
    expect(card).toMatch(/border-accent-primary bg-tint-primary/);
    expect(card).toMatch(/rounded-control \$\{ready \? 'bg-accent-primary'/);
    expect(card).toMatch(/rounded-tag px-2 py-0\.5 \$\{ready \? 'bg-accent-primary'/);
  });

  it('shows the cycle day once, inside the wheel', () => {
    const cycle = stripComments(readFileSync(join(root, 'app/app/(tabs)/cycle.tsx'), 'utf8'));
    expect(cycle).not.toMatch(/dayCounter|focus\.currentPhase/);
  });
});

const ANIMATED_LOOP_ALLOWLIST = [
  'components/CameraProcessingIndicator.tsx',
  'components/SmartCameraFrame.tsx',
  'components/loggy/useLoggyClock.ts',
  `${LIBRARY}/components/SkeletonLoader.tsx`,
];

describe('Phase 6: empty states, illustrations and decorative motion', () => {
  it('runs no infinite animation outside the allowlisted spinners', () => {
    const offenders = occurrences(/withRepeat\(/g)
      .map((hit) => hit.file)
      .filter((file) => !ANIMATED_LOOP_ALLOWLIST.includes(file));
    expect(offenders).toEqual([]);
  });

  it('draws no blurred glow blobs', () => {
    expect(occurrences(/\bblur-3xl\b|filter:\s*['"]blur\(/g)).toEqual([]);
  });

  it('keeps the onboarding landing free of background shapes', () => {
    const landing = stripComments(
      readFileSync(join(root, 'app/app/onboarding/landing.tsx'), 'utf8')
    );
    expect(landing).not.toMatch(/rounded-full opacity|SCREEN_WIDTH|SCREEN_HEIGHT|\bStar\b/);
  });

  it('draws the empty state icon plainly with a secondary button by default', () => {
    const source = stripComments(
      readFileSync(join(root, LIBRARY, 'components/EmptyStateCard.tsx'), 'utf8')
    );
    expect(source).not.toMatch(/\bh-40\b|\bw-40\b|tint\.primary10/);
    expect(source).toMatch(/buttonVariant = 'secondary'/);
  });
});

const EM_DASH_ALLOWLIST = [
  'cardio.json:cardio.noPace',
  'cycle.json:cycle.comparison.flowLegend',
  'cycle.json:cycle.comparison.symptomLegend',
  'cycle.json:cycle.comparison.numberLegend',
];
const EXCLAMATION_CEILING = 3;
const SPARKLES_ALLOWLIST = [
  'app/app/(tabs)/nutrition/food.tsx',
  'app/app/onboarding/musclog-api.tsx',
  'components/DailySummaryBottomMenu.tsx',
  'components/SmartCameraModePicker.tsx',
  'components/camera/CameraModeButton.tsx',
  'components/camera/PhotoChoiceSheet.tsx',
  'components/coach/PeriodReviewButton.tsx',
  'components/modals/AINotConfiguredModal.tsx',
  'components/modals/AiContextSheet.tsx',
  'components/modals/AddFoodModal.tsx',
  'components/modals/AddMealModal.tsx',
  'components/modals/CreateWorkoutModal.tsx',
  'components/modals/CreateWorkoutOptionsModal.tsx',
  'components/modals/GenerateWorkoutWithAiModal.tsx',
  'components/modals/PastWorkoutBottomMenu.tsx',
  'components/modals/SmartCameraShell.tsx',
  'components/nutrition/FoodQuickActions.tsx',
  'components/nutrition/LabelCapturePanel.tsx',
  'components/nutrition/foodQuickActionOptions.ts',
];
const PROPER_NOUNS =
  /\b(Health Connect|Apple( Health| Intelligence)?|Open Food Facts|Canadian Nutrient File|Foundation Foods|Weekly Review|Musclog Iron|Musclog Cloud|Tokenmaxxing|English|Kinetic \w+|Retro(?: Dark| Light)?|Game Boy|Gemini|Google( AI Studio)?|Claude|Comeback|OpenAI|HealthKit|Musclog|Loggy|Sherlock Holmes|Monday|Smith|Discord|GitHub|NHS|Keiser|Tonal|Strong|Hevy|FitNotes|Bluetooth)\b/g;
const SMALL_WORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'of',
  'to',
  'in',
  'on',
  'for',
  'by',
  'with',
  'at',
  'from',
  'vs',
  'per',
  'your',
  'my',
]);

describe('Phase 7: copy', () => {
  it('writes no em dash in en-us copy outside the placeholders', () => {
    const dashes = localeStrings('en-us')
      .filter(([key, value]) => value.includes('—') && !EM_DASH_ALLOWLIST.includes(key))
      .map(([key]) => key);
    expect(dashes).toEqual([]);
  });

  it('writes no marketing filler in en-us copy, the website included', () => {
    const filler =
      /\b(journey|crush(?:ing|es|ed)?|powerful|smarter|effortless(?:ly)?|supercharge[sd]?|seamless(?:ly)?|elevate[sd]?|game[- ]chang\w*|revolutioni[sz]\w*|lock in|unleash\w*|digital sovereignty)\b/i;
    const unlockAllowed = new Set(['cycle.json', 'opticalTransfer.json']);
    const dir = localeDir('en-us');
    const hits: string[] = [];
    const walk = (node: unknown, file: string, key: string) => {
      if (typeof node === 'string') {
        const unlock = /\bunlock\w*/i.test(node) && !unlockAllowed.has(file);
        if (filler.test(node) || unlock) {
          hits.push(`${file}:${key} = ${node}`);
        }
      } else if (node && typeof node === 'object') {
        for (const [child, value] of Object.entries(node)) {
          walk(value, file, key ? `${key}.${child}` : child);
        }
      }
    };
    for (const name of readdirSync(dir)) {
      if (name.endsWith('.json')) {
        walk(JSON.parse(readFileSync(join(dir, name), 'utf8')), name, '');
      }
    }
    expect(hits).toEqual([]);
  });

  it('keeps exclamation marks for real celebrations', () => {
    const shouting = localeStrings('en-us').filter(([, value]) => value.trimEnd().endsWith('!'));
    expect(shouting.length).toBeLessThanOrEqual(EXCLAMATION_CEILING);
  });

  it('sets short en-us labels in sentence case', () => {
    const titleCase = localeStrings('en-us')
      .filter(([, value]) => {
        if (/[.!?]\s/.test(value) || (value.includes('{{') && value.length > 60)) {
          return false;
        }
        const words = value.replace(PROPER_NOUNS, '').match(/[A-Za-z][A-Za-z'’-]*/g) ?? [];
        const all = value.match(/[A-Za-z][A-Za-z'’-]*/g) ?? [];
        if (all.length < 2 || all.length > 7) {
          return false;
        }
        const rest = words.slice(value.startsWith(words[0] ?? '') ? 1 : 0);
        const capitalised = rest.filter(
          (word) =>
            /^[A-Z][a-z]/.test(word) &&
            !/[A-Z]/.test(word.slice(1)) &&
            !SMALL_WORDS.has(word.toLowerCase()) &&
            !/ - /.test(value)
        );
        const lower = rest.filter((word) => /^[a-z]/.test(word) && !SMALL_WORDS.has(word));
        return capitalised.length > 0 && lower.length === 0;
      })
      .map(([key, value]) => `${key} = ${value}`);
    expect(titleCase).toEqual([]);
  });

  it('uses Sparkles only on AI affordances', () => {
    const offenders = occurrences(/\bSparkles\b/g)
      .map((hit) => hit.file)
      .filter((file) => !SPARKLES_ALLOWLIST.includes(file));
    expect(offenders).toEqual([]);
  });
});

describe('Phase 8: screen headers and wayfinding', () => {
  const SCREENS: [string, string | null, string | null][] = [
    ['app/app/(tabs)/settings.tsx', null, null],
    ['app/app/(tabs)/progress.tsx', null, '"progress"'],
    ['app/app/(tabs)/profile.tsx', 'profile', null],
    ['app/app/(tabs)/notes.tsx', 'notes', null],
    ['app/app/(tabs)/cycle.tsx', 'cycle', '"cycle"'],
    ['app/app/(tabs)/weekly-review.tsx', 'checkin', '{WEEKLY_REVIEW_LOCK_AREAS}'],
    ['app/app/comeback.tsx', null, '{COMEBACK_LOCK_AREAS}'],
    ['app/app/devices/index.tsx', null, null],
    ['app/app/devices/add.tsx', null, null],
    ['app/app/devices/[id].tsx', null, null],
    ['app/app/year-in-review.tsx', null, '{YEAR_IN_REVIEW_LOCK_AREAS}'],
    ['app/app/(tabs)/workout/workouts.tsx', 'workouts', '"workout"'],
    ['app/app/(tabs)/nutrition/food.tsx', 'food', '"nutrition"'],
    ['app/app/onboarding/ai-setup.tsx', null, null],
    ['app/app/onboarding/ai-provider.tsx', null, null],
    ['app/app/onboarding/ai-chat.tsx', null, null],
    ['app/app/onboarding/ai-external.tsx', null, null],
    ['components/aiOnboarding/ReviewScaffold.tsx', null, null],
  ];

  it.each(SCREENS)('%s renders ScreenHeader', (file, destination, lockArea) => {
    const source = stripComments(readFileSync(join(root, file), 'utf8'));
    expect(source.match(/<ScreenHeader\b/g)).toHaveLength(1);
    if (destination) {
      expect(source).toContain(`destination="${destination}"`);
    } else {
      expect(source).not.toMatch(/\bdestination=/);
    }

    if (lockArea) {
      expect(source).toContain(`lockArea=${lockArea}`);
      expect(source.indexOf('<ScreenHeader')).toBeLessThan(source.indexOf('<AreaLockGate'));
    }
  });

  it.each(SCREENS)('%s hand-rolls no screen title or back button', (file) => {
    const source = stripComments(readFileSync(join(root, file), 'utf8'));
    expect(source).not.toMatch(/\btext-4xl\b|fontSize\['4xl'\]|\bArrowLeft\b/);
  });

  it('no screen turns the native stack header back on', () => {
    expect(occurrences(/headerShown:\s*true/g)).toEqual([]);
  });
});

describe('virtualized paginated lists', () => {
  const VIRTUALIZED: [string, string][] = [
    ['components/modals/PastWorkoutsHistoryModal.tsx', 'SectionList'],
    ['components/modals/BodyMetricsHistoryModal.tsx', 'FlatList'],
    ['components/modals/MyMealsModal.tsx', 'FlatList'],
    ['components/modals/FoodSearchModal.tsx', 'FlatList'],
  ];

  it.each(VIRTUALIZED)('%s renders a %s that loads the next page on scroll', (file, list) => {
    const source = readFileSync(join(root, file), 'utf8');
    expect(source).toContain(`<${list}`);
    expect(source).toContain('onEndReached=');
    expect(source.match(/<ScrollView\b(?![^>]*\bhorizontal\b)/g)).toBeNull();
    expect(source).not.toMatch(/Button[^>]*onPress=\{loadMore\w*\}/);
  });

  it.each([
    'components/modals/exercisePicker/ExercisePickerList.tsx',
    'components/modals/ExercisesModal.tsx',
  ])('%s draws its exercise rows with a FlatList', (file) => {
    const source = readFileSync(join(root, file), 'utf8');
    expect(source).toContain('<FlatList');
    expect(source).not.toMatch(/<(ScrollView|KeyboardAwareScrollView)\b/);
    expect(source).not.toMatch(/Button[^>]*onPress=\{(picker\.)?loadMore\}/);
  });

  it('pages the exercise picker and the coach history on scroll', () => {
    const picker = readFileSync(
      join(root, 'components/modals/exercisePicker/ExercisePickerList.tsx'),
      'utf8'
    );
    const coach = readFileSync(join(root, 'components/modals/CoachModal.tsx'), 'utf8');
    expect(picker).toContain('onEndReached=');
    expect(coach).toContain('isInfiniteScrollEnabled: true');
  });

  it('pages the food search tail on scroll and offers "show more" only above it', () => {
    const rows = readFileSync(join(root, 'components/modals/foodSearchRows.ts'), 'utf8');
    expect(rows).not.toMatch(/from 'react-native'/);
    expect(rows).not.toMatch(/loadMoreFavorites|loadMoreMeals/);
  });
});

describe('Phase 10: geometry and type', () => {
  it('rounds only by role: tag, inner, control, card, sheet or full', () => {
    expect(
      occurrences(
        /(?<=["'`\s])-?rounded(?:-(?:t|b|l|r|tl|tr|bl|br))?(?:-(?:sm|md|lg|xl|2xl|3xl))?(?=["'`\s])/g
      )
    ).toEqual([]);
  });

  it('keeps the theme radius tokens on the shared scale', () => {
    const shape = readFileSync(join(root, 'node_modules/platework/theme/shape.js'), 'utf8');
    const tailwind = readFileSync(join(root, 'tailwind.config.js'), 'utf8');
    expect(shape).toMatch(/control:\s*8\b/);
    expect(shape).toMatch(/card:\s*12\b/);
    expect(tailwind).toMatch(/require\('platework\/tailwind-preset'\)/);
    expect(tailwind).not.toMatch(/borderRadius/);
  });

  it('never sets text heavier than bold', () => {
    expect(
      occurrences(
        /\bfont-(black|extrabold)\b|fontWeight\.(black|extrabold)\b|fontWeight:\s*['"](800|900)['"]/g
      )
    ).toEqual([]);
  });

  it('sets small text at most semibold', () => {
    const smallBold =
      /["'`][^"'`\n]*\btext-(xs|sm|base)\b[^"'`\n]*\bfont-bold\b|["'`][^"'`\n]*\bfont-bold\b[^"'`\n]*\btext-(xs|sm|base)\b/g;
    expect(occurrences(smallBold)).toEqual([]);
  });

  it('squeezes no text with negative letter-spacing', () => {
    expect(occurrences(/\btracking-tight(er)?\b|letterSpacing\.tight\b/g)).toEqual([]);
  });

  it('draws cards without a drop shadow', () => {
    const surface = stripComments(
      readFileSync(join(root, LIBRARY, 'components/cardSurface.ts'), 'utf8')
    );
    expect(surface).not.toMatch(/shadow/);
  });

  it('counts down with tabular figures, so a ticking clock does not shift sideways', () => {
    for (const file of [
      'components/workout/session/RestTimerBar.tsx',
      'components/workout/session/WorkTimerBar.tsx',
    ]) {
      expect(readFileSync(join(root, file), 'utf8')).toMatch(/tabular-nums/);
    }
  });
});

describe('Website: no decorative layers', () => {
  function websiteFiles(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (name === '__tests__' || name === 'node_modules' || name === 'posts') {
        continue;
      }

      if (statSync(full).isDirectory()) {
        websiteFiles(full, out);
      } else if (/\.tsx$/.test(name) && name !== 'test.tsx') {
        out.push(full);
      }
    }

    return out;
  }

  const files = [
    ...websiteFiles(join(root, 'app', '(website)')),
    ...websiteFiles(join(root, 'components', 'website')),
  ];

  function offenders(pattern: RegExp): string[] {
    return files
      .filter((file) => pattern.test(stripComments(readFileSync(file, 'utf8'))))
      .map((file) => relative(root, file).replace(/\\/g, '/'));
  }

  it.each([
    ['blurred glow blobs', /blur-\[\d+px\]|blur-[23]xl/],
    ['frosted glass', /backdrop-blur|backdropFilter/],
    [
      'dot and grid patterns',
      /DotPattern|GridPattern|FloatingShapes|SectionBackground|HeroBackground/,
    ],
    ['gradient surfaces', /bg-gradient-to|linear-gradient\(/],
    ['letter-spaced microtext', /tracking-\[[\d.]+em\]/],
    ['all-caps labels', /["' `]uppercase["' `]/],
    ['weights above bold', /font-(extrabold|black)\b/],
    ['size-named radii', /rounded-(sm|md|lg|xl|2xl|3xl)\b/],
    ['cast shadows', /shadow-(\[|2xl|xl|lg)/],
  ])('has no %s', (_label, pattern) => {
    expect(offenders(pattern)).toEqual([]);
  });

  it('keeps the homepage to sections that each carry their own content', () => {
    const home = stripComments(
      readFileSync(join(root, 'app/(website)/[locale]/index.web.tsx'), 'utf8')
    );
    expect(home).not.toMatch(/export function (Features|HowItWorks)\b/);
    expect(home).not.toMatch(/website\.(features|howItWorks)\b/);
    expect(home.match(/id="features"/g)).toHaveLength(1);
    expect(home.match(/<WebsiteLoggy\b/g)).toHaveLength(1);
  });
});

describe('Skins: the memphis look lives in one place', () => {
  const skinFiles = appFiles
    .map((file) => relative(root, file).replace(/\\/g, '/'))
    .filter((file) => file.startsWith(`${LIBRARY}/skin/`));
  const sourceOf = (file: string) => stripComments(readFileSync(join(root, file), 'utf8'));

  it('names a theme only where a theme is picked', () => {
    expect(occurrences(/['"]kinetic-[a-z]+['"]/g).map((hit) => hit.file)).toEqual([
      'components/modals/VisualSettingsModal.tsx',
    ]);
  });

  it('writes no colour literal in a skin component: colours arrive as props from the skin', () => {
    expect(skinFiles.filter((file) => /#[0-9a-fA-F]{3,8}\b/.test(sourceOf(file)))).toEqual([]);
  });

  it('draws the plate as a layer, never as a shadow style', () => {
    expect(
      skinFiles.filter((file) => /\b(shadow\w*|boxShadow|elevation)\b/.test(sourceOf(file)))
    ).toEqual([]);
  });

  it('keeps every decoration static, hidden from assistive technology and touch-proof', () => {
    const decorations = skinFiles.filter((file) => file.startsWith(`${LIBRARY}/skin/decor/`));

    expect(decorations.length).toBeGreaterThan(0);
    for (const file of decorations) {
      const source = sourceOf(file);
      expect(source).toContain('{...DECORATIVE_SVG_PROPS}');
      expect(source).toContain('pointerEvents="none"');
      expect(source).not.toMatch(/withRepeat|withSequence|useAnimatedStyle/);
    }
  });
});
