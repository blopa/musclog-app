import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import * as ts from 'typescript';

const root = join(__dirname, '..', '..');
const PLAIN_BOXES = new Set(['View', 'Pressable', 'TouchableOpacity']);
const ROUNDED_CARD = /(^|\s)rounded-(control|card|sheet)(\s|$)/;
const CARD_SURFACE = /(^|\s)(bg-bg-card(Elevated)?|border)(\s|$)/;
const CARD_FILL_STYLE = /backgroundColor:\s*(theme\.colors\.background\.card(Elevated)?|cardBg)\b/;

const BRANCHES = 'draws this on flat themes only; Retro takes its own branch';
const THUMBNAIL = 'a frame around a picture';
const TOOLTIP = 'a tooltip floating over the plot';

// How many hand-built cards each file may keep, and why they are not skinned.
const DRAWS_ITS_OWN: Record<string, [number, string]> = {
  'app/app/onboarding/nutrition-goals-results.tsx': [1, BRANCHES],
  'app/app/onboarding/personalized-goals.tsx': [1, BRANCHES],
  'app/app/onboarding/quick-goals.tsx': [1, BRANCHES],
  'app/app/onboarding/training-setup.tsx': [1, BRANCHES],
  'components/FilterTabs.tsx': [1, BRANCHES],
  'components/MacroInput.tsx': [1, BRANCHES],
  'components/NavigationMenu.tsx': [1, BRANCHES],
  'components/OptionsSelector.tsx': [1, BRANCHES],
  'components/WorkoutHistoryExerciseItem.tsx': [1, THUMBNAIL],
  'components/cards/AdditionalNutritionCard.tsx': [1, BRANCHES],
  'components/cards/FoodInfoCard.tsx': [1, BRANCHES],
  'components/cards/FoodSearchItemCard.tsx': [2, BRANCHES],
  'components/charts/AreaChart.tsx': [1, TOOLTIP],
  'components/charts/BarChart.tsx': [1, TOOLTIP],
  'components/charts/LineChart.tsx': [1, TOOLTIP],
  'components/charts/MultipleLinesChart.tsx': [1, TOOLTIP],
  'components/charts/StackedBarChart.tsx': [1, TOOLTIP],
  'components/charts/TrainingConsistencyChart.tsx': [1, TOOLTIP],
  'components/cycle/CycleComparison.tsx': [1, 'a small cell of a day grid'],
  'components/home/HomeActionsPicker.tsx': [1, BRANCHES],
  'components/localModels/LocalModelCard.tsx': [1, 'a progress bar track'],
  'components/modals/BarcodeTextSearchSheet.tsx': [1, BRANCHES],
  'components/modals/CenteredModal.tsx': [1, BRANCHES],
  'components/modals/CoachModal.tsx': [1, 'the placeholder of a picture that failed to load'],
  'components/modals/ConfirmationModal.tsx': [1, BRANCHES],
  'components/modals/ExerciseGoalCreationModal.tsx': [1, THUMBNAIL],
  'components/modals/ExercisesModal.tsx': [1, THUMBNAIL],
  'components/modals/FoodNotFoundModal.tsx': [2, BRANCHES],
  'components/modals/FoodSearchModal.tsx': [3, BRANCHES],
  'components/modals/FreeSessionExerciseCompleteModal.tsx': [1, THUMBNAIL],
  'components/modals/GoalWizardModal.tsx': [1, BRANCHES],
  'components/modals/SelectModal.tsx': [1, BRANCHES],
  'components/modals/WorkoutSessionOverviewModal.tsx': [1, THUMBNAIL],
  'components/nutrition/CalorieTargetCard.tsx': [1, BRANCHES],
  'components/theme/Accordion.tsx': [1, BRANCHES],
  'components/theme/Chip.tsx': [1, BRANCHES],
  'components/theme/IconPicker.tsx': [2, BRANCHES],
  'components/theme/ListGroup.tsx': [1, BRANCHES],
  'components/theme/NumericInput.tsx': [1, BRANCHES],
  'components/theme/PickerButton.tsx': [1, BRANCHES],
  'components/theme/StepperInlineInput.tsx': [1, BRANCHES],
  'components/theme/ToggleInput.tsx': [1, BRANCHES],
  'components/workout/session/InlineSetRow.tsx': [
    2,
    'the dense set table, where plates would not fit',
  ],
};

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = relative(root, full).replace(/\\/g, '/');
    if (
      ['__tests__', 'node_modules'].includes(name) ||
      ['app/app/test', 'app/(website)', 'components/website', 'components/skin'].includes(rel)
    ) {
      continue;
    }

    if (statSync(full).isDirectory()) {
      sourceFiles(full, out);
    } else if (/\.tsx$/.test(name) && !/\.web\.tsx$/.test(name)) {
      out.push(full);
    }
  }

  return out;
}

function unskinnedCards(file: string, source: string): number[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const lines: number[] = [];

  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      PLAIN_BOXES.has(node.tagName.getText(sf))
    ) {
      let className = '';
      let style = '';
      for (const attr of node.attributes.properties) {
        if (!ts.isJsxAttribute(attr) || !attr.initializer) {
          continue;
        }

        const text = attr.initializer.getText(sf);
        if (attr.name.getText(sf) === 'className') {
          className = text.replace(/[{}`'"]/g, ' ');
        } else if (attr.name.getText(sf) === 'style') {
          style = text;
        }
      }

      const byClass = ROUNDED_CARD.test(className) && CARD_SURFACE.test(className);
      const byStyle = CARD_FILL_STYLE.test(style) && /borderRadius/.test(style);
      if (byClass || byStyle) {
        lines.push(sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1);
      }
    }

    ts.forEachChild(node, visit);
  };
  visit(sf);

  return lines;
}

describe('cards follow the theme skin', () => {
  const found = ['app', 'components']
    .flatMap((dir) => sourceFiles(join(root, dir)))
    .map((file) => ({
      file: relative(root, file).replace(/\\/g, '/'),
      lines: unskinnedCards(file, readFileSync(file, 'utf8')),
    }))
    .filter(({ lines }) => lines.length > 0);

  it('every hand-built card is a SkinBox, SkinPressable or GenericCard', () => {
    const offenders = found
      .filter(({ file, lines }) => lines.length > (DRAWS_ITS_OWN[file]?.[0] ?? 0))
      .map(({ file, lines }) => `${file}:${lines.join(',')}`);

    expect(offenders).toEqual([]);
  });

  it('allows no more than a file still draws', () => {
    const counts = new Map(found.map(({ file, lines }) => [file, lines.length]));

    expect(
      Object.entries(DRAWS_ITS_OWN).filter(([file, [allowed]]) => counts.get(file) !== allowed)
    ).toEqual([]);
  });

  it('recognises a card built from classes or from styles', () => {
    expect(unskinnedCards('a.tsx', '<View className="rounded-card border p-4" />')).toEqual([1]);
    expect(
      unskinnedCards(
        'b.tsx',
        '<View style={{ backgroundColor: theme.colors.background.card, borderRadius: 8 }} />'
      )
    ).toEqual([1]);
    expect(unskinnedCards('c.tsx', '<SkinBox className="rounded-card border p-4" />')).toEqual([]);
    expect(unskinnedCards('d.tsx', '<View className="rounded-tag bg-bg-tint px-2" />')).toEqual([]);
  });
});
