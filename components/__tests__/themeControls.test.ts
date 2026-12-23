import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');

function code(path: string): string {
  return readFileSync(join(root, path), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function elementProps(source: string, tag: string): string {
  const start = source.indexOf(`<${tag}`);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = source.indexOf('/>', start);
  return source.slice(start, end);
}

describe('dashed add buttons', () => {
  it('has no DashedButton or dashed variant left outside the test folders', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(join(root, dir))) {
        const rel = join(dir, name);
        if (name === '__tests__' || rel === join('app', 'app', 'test')) continue;
        if (statSync(join(root, rel)).isDirectory()) walk(rel);
        else if (/\.tsx?$/.test(name)) files.push(rel);
      }
    };
    walk('components');
    walk(join('app', 'app'));

    const offenders = files.filter((rel) => {
      const source = code(rel);
      return source.includes('DashedButton') || /variant="dashed"/.test(source);
    });
    expect(offenders).toEqual([]);
  });
});

describe('NumericTextField', () => {
  const source = code('components/theme/NumericTextField.tsx');

  it('never hands its placeholder to the native input', () => {
    // A centered Android TextInput with a native placeholder puts the caret at the far edge of
    // an empty field on first focus (the RIR field in the set-details sheet). The placeholder is
    // drawn as an overlay instead.
    expect(elementProps(source, 'TextInput')).not.toMatch(/\bplaceholder(TextColor)?=/);
  });

  it('hides the drawn placeholder while the field is focused', () => {
    expect(source).toMatch(/showPlaceholder\s*=[^;]*!focused/);
  });

  it('keeps the drawn placeholder out of the way of taps and screen readers', () => {
    expect(source).toContain('pointerEvents="none"');
    expect(source).toContain('importantForAccessibility="no-hide-descendants"');
  });

  it('outlines its surface instead of relying on a fill that can match the sheet', () => {
    expect(source).toMatch(/surface \? theme\.colors\.background\.ink10/);
    expect(source).toMatch(
      /focused && surface\)\s*\{\s*borderColor = theme\.colors\.accent\.primary/
    );
    expect(source).toMatch(/size === 'field' \? theme\.colors\.background\.card :/);
    expect(source).toMatch(/borderWidth: theme\.borderWidth\.thin,/);
    expect(source).toMatch(/borderBottomWidth: theme\.borderWidth\.medium,/);
  });
});

describe('ListRow', () => {
  const source = code('components/theme/ListRow.tsx');

  it('shows a value next to the chevron rather than in its place', () => {
    const valueAt = source.indexOf('{value ? (');
    const trailingAt = source.indexOf('{trailing === undefined ? defaultTrailing : trailing}');
    expect(valueAt).toBeGreaterThanOrEqual(0);
    expect(trailingAt).toBeGreaterThan(valueAt);
  });

  it.each(['components/workout/session/GuidedExerciseView.tsx'])(
    '%s keeps the chevron on rows that show a value',
    (path) => {
      expect(code(path)).not.toMatch(/trailing=\{\s*<Text/);
    }
  );
});

const THEMED_FILES = [
  'app/app/(tabs)/weekly-review.tsx',
  'app/app/test/progression-flow.tsx',
  'components/ZoomableImageModal.tsx',
  'components/modals/EditGymModal.tsx',
  'components/modals/ReplaceExerciseModal.tsx',
  'components/modals/SmartCameraShell.tsx',
  'components/modals/WorkoutSettingsModal.tsx',
  'components/weeklyReview/NutritionReviewSection.tsx',
  'components/weeklyReview/TrainingReviewSection.tsx',
  'components/workout/ExerciseAliasesSection.tsx',
  'components/workout/ExerciseRestrictionSection.tsx',
  'components/workout/WeightUnitOverridePicker.tsx',
  'components/workout/WorkoutSummaryProgression.tsx',
  'components/workout/WorkoutTodayCard.tsx',
  'components/workout/session/ExerciseHeader.tsx',
  'components/workout/session/GuidedExerciseView.tsx',
  'components/workout/session/ProgressionWhySheet.tsx',
  'components/workout/session/SessionTopBar.tsx',
  'components/workout/session/SetDetailsSheet.tsx',
];

const RAW_TEXT_INPUT = /import\s*\{[^}]*\bTextInput\b[^}]*\}\s*from\s*'react-native'/;

describe('theme controls', () => {
  it('pairs segmented labels with the ink for their actual background', () => {
    const source = code('components/theme/SegmentedControl.tsx');
    expect(source).toContain('backgroundColor: theme.colors.accent.primary');
    expect(source).not.toContain('LinearGradient');
    expect(source).toContain('font-semibold text-text-on-accent');
    expect(source).toContain('font-medium text-text-secondary');
    expect(source).not.toContain('text-text-tertiary');
  });

  it('marks the selected segment with the accent in every full-width variant', () => {
    const source = code('components/theme/SegmentedControl.tsx');
    expect(source).toMatch(
      /\{isSelected \? \(\s*<View\s+style=\{\{[^}]*backgroundColor: theme.colors.accent.primary/
    );
    expect(source).not.toContain('bg-bg-card ');
    expect(source).not.toMatch(/variant === 'gradient' && isSelected/);
  });

  it.each([
    'components/EditPhysicalStatsBody.tsx',
    'components/modals/BasicSettingsModal.tsx',
    'components/modals/CoachModal.tsx',
    'components/modals/CreateWorkoutModal.tsx',
  ])('%s inks its segment icons for the accent fill', (path) => {
    const source = code(path);
    expect(source).toMatch(/icon: \(_selected: boolean, color: string\) =>/);
    expect(source).toContain('color={color}');
  });

  it('uses label-only filter tabs in the past workout history menu', () => {
    const source = code('components/modals/PastWorkoutsHistoryFilterMenu.tsx');
    expect(source).toContain('<FilterTabs');
    expect(source).toContain('tabs={workoutTypes}');
    expect(source).toContain('tabs={dateRangeTabs}');
    expect(source).not.toContain('<SegmentedControl');
    expect(source).not.toMatch(/\bicon\s*:/);
  });

  it('passes selectedInk to renderSegmentIcon in the plated path', () => {
    const source = code('components/theme/SegmentedControl.tsx');
    const platedSource = source.slice(source.indexOf('function PlatedSegmentedControl'));
    expect(platedSource).toMatch(/renderSegmentIcon\([^)]*selectedInk[^)]*\)/);
  });

  it('announces every segment as a radio, whatever the variant', () => {
    const source = code('components/theme/SegmentedControl.tsx');
    expect(source.match(/accessibilityRole="radiogroup"/g)).toHaveLength(3);
    expect(source.match(/<SegmentOption\b/g)).toHaveLength(3);
    expect(source.match(/<Pressable\b/g)).toHaveLength(1);
    expect(source).toContain('accessibilityRole="radio"');
    expect(source).toContain('checked: isSelected');
    expect(source).not.toContain('accessibilityRole="button"');
  });

  it('uses the full-width pill for every setting value in the notification settings', () => {
    const source = code('components/modals/NotificationsSettingsModal.tsx');
    const controls = source.split('<SegmentedControl').slice(1);
    expect(controls.length).toBeGreaterThan(0);
    for (const control of controls) {
      const props = control.slice(0, control.indexOf('/>'));
      expect(props).toContain('variant="pill"');
      expect(props).toMatch(/\bfullWidth\b/);
    }
  });

  it('stretches a fullWidth pill and shares the track between its options', () => {
    const source = code('components/theme/SegmentedControl.tsx');
    expect(source).toContain("fullWidth ? 'self-stretch' : 'self-start'");
    expect(source).toContain("sharesEvenly ? 'flex-1 justify-center'");
  });

  it('lets a full-width pill size to its labels and wrap when they cannot share the track', () => {
    const source = code('components/theme/SegmentedControl.tsx');
    expect(source).toContain("'flex-auto justify-center'");
    expect(source).toMatch(/flex-row flex-wrap gap-1 rounded-control bg-bg-tint p-1/);
    expect(source).toContain('labelsFitEvenly');
  });

  it.each(THEMED_FILES)('%s builds its controls from components/theme', (path) => {
    const source = code(path);
    expect(source).not.toContain('<Pressable');
    expect(source).not.toMatch(RAW_TEXT_INPUT);
    expect(source).toContain("from '@/components/theme/");
  });

  it.each([
    'components/workout/session/SetDetailsSheet.tsx',
    'components/workout/session/GuidedExerciseView.tsx',
    'components/workout/session/InlineSetRow.tsx',
  ])('%s enters set numbers through NumericTextField', (path) => {
    const source = code(path);
    expect(source).toContain('<NumericTextField');
    expect(source).not.toMatch(RAW_TEXT_INPUT);
  });
});

describe('form save footers', () => {
  const FOOTER_FORMS = [
    'components/modals/CreateWorkoutModal.tsx',
    'components/modals/CreateExerciseModal.tsx',
    'components/modals/CreateCustomFoodModal.tsx',
    'components/modals/EditFoodModal.tsx',
    'components/modals/GenericEditModal.tsx',
    'components/modals/EditPastWorkoutDataModal.tsx',
    'components/modals/AddUserMetricEntryModal.tsx',
    'components/modals/CreateEditPlanModal.tsx',
    'components/modals/EditPersonalInfoModal.tsx',
    'components/modals/EditFitnessDetailsModal.tsx',
    'components/modals/WorkoutPlanPickerModal.tsx',
    'components/modals/EditWorkoutMetadataModal.tsx',
    'components/modals/FoodMealTrackingDetailsModal.tsx',
    'components/modals/ScannedFoodDetailsModal.tsx',
    'components/modals/CreateMealModal.tsx',
  ];

  it.each(FOOTER_FORMS)('%s saves from FormFooter with no icon', (path) => {
    const source = code(path);
    expect(source).toContain("from '@/components/theme/FormFooter'");
    expect(source).not.toMatch(/icon=\{(Check|CheckCircle2?|Save)\}/);
  });
});
