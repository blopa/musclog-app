import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..');

function source(relativePath: string): string {
  return readFileSync(join(ROOT, relativePath), 'utf8').replace(/\s+/g, ' ');
}

const LEAF_PROPS: Array<[string, string]> = [
  ['components/BarcodeInput.tsx', 'onScanPress'],
  ['components/modals/FoodSearchModal.tsx', 'onBarcodeScanPress'],
];

const LEAVES = [
  'components/BarcodeInput.tsx',
  'components/nutrition/FoodQuickActions.tsx',
  'components/modals/AddFoodModal.tsx',
  'components/modals/FoodSearchModal.tsx',
];

const CALLERS = [
  'components/modals/CreateCustomFoodModal.tsx',
  'components/modals/EditFoodModal.tsx',
  'components/modals/AddFoodItemToMealModal.tsx',
];

const SCREEN_OWNERS = [
  'components/home/HomeModals.tsx',
  'app/app/(tabs)/nutrition/food.tsx',
  'app/app/test/modals.tsx',
];

const OTHER_OWNERS = [
  'context/VoiceCommandContext.tsx',
  'components/settings/VoiceToolsSheet.tsx',
  'hooks/useNavCenterAction.ts',
  'components/modals/MyMealsModal.tsx',
  'components/modals/OpticalTransferModal.tsx',
  'app/app/onboarding/landing.tsx',
  'components/comeback/ComebackTips.tsx',
  'hooks/useAvailableHomeActions.ts',
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

describe('camera call to action guards: leaves', () => {
  it.each(LEAVES)('%s does not read the camera hook', (file) => {
    expect(source(file)).not.toContain('useHasCamera');
  });

  it.each(LEAF_PROPS)('%s makes %s optional and conditionally renders its button', (file, prop) => {
    const text = source(file);
    const p = escapeRegExp(prop);

    expect(text).toMatch(new RegExp(`${p}\\?: \\([^)]*\\) => void`));
    expect(text).toMatch(new RegExp(`(\\{\\s*${p} \\?|&& ${p} \\?)`));
  });
});

describe('camera call to action guards: add food rows', () => {
  it('only renders camera rows when their handlers are available', () => {
    const text = source('components/modals/AddFoodModal.tsx');

    expect(text).toMatch(/onScanBarcodePress\?: \([^)]*\) => void/);
    expect(text).toMatch(/onAiCameraPress\?: \([^)]*\) => void/);
    expect(text).toMatch(/key: 'scan', [^}]*onPress: onScanBarcodePress,/);
    expect(text).toMatch(/key: 'ai', [^}]*onPress: isAiEnabled \? onAiCameraPress : undefined,/);
    // Both the highlighted buttons and the remaining rows are derived from available handlers.
    expect(text).toContain('const availableRows = rows.filter((row) => row.onPress !== undefined)');
    expect(text).toContain('availableRows.some((row) => row.key === action)');
    expect(text).toContain('const remainingRows = availableRows.filter(');
    expect(text).toContain('if (onPress && highlightedActions.includes(key))');
    expect(text).toContain('highlightedHandlers[key] = pressMethod(onPress)');
    expect(text).toContain('handlers={highlightedHandlers}');
    expect(text).toMatch(
      /remainingRows\.map\(\(\{ key, icon, titleKey, descriptionKey, onPress \}\) => onPress \? \( <TrackingMethodButton[^>]*onPress=\{pressMethod\(onPress\)\}/
    );
    expect(text).toMatch(
      /const pressMethod = .* => \(\) => \{ onPress\(selectedMeal\); onClose\(\); \}/
    );
  });
});

describe('camera call to action guards: single source', () => {
  it('SmartCameraContextType does not carry hasCamera', () => {
    const text = source('context/SmartCameraContext.tsx');
    const typeBody = text.slice(
      text.indexOf('type SmartCameraContextType = {'),
      text.indexOf('};', text.indexOf('type SmartCameraContextType = {'))
    );

    expect(typeBody).not.toContain('hasCamera');
  });

  it('the SmartCameraContext provider keeps the backstop', () => {
    expect(source('context/SmartCameraContext.tsx')).toContain('if (!hasCamera) { return; }');
  });
});

describe('camera call to action guards: form scanner', () => {
  it('useBarcodeCameraModal gates its scanner on useHasCamera', () => {
    const text = source('components/modals/useBarcodeCameraModal.tsx');

    expect(text).toContain('useHasCamera()');
    expect(text).toContain('hasCamera ? ');
  });

  it.each(CALLERS)('%s does not read the camera hook itself', (file) => {
    expect(source(file)).not.toContain('useHasCamera');
  });
});

describe('camera call to action guards: owners', () => {
  it.each(SCREEN_OWNERS)('%s reads hasCamera and gates its handlers on it', (file) => {
    const text = source(file);

    expect(text).toContain('useHasCamera()');
    expect(text).toContain('hasCamera ?');
  });

  it.each(OTHER_OWNERS)('%s calls useHasCamera imported from CameraView', (file) => {
    const text = source(file);

    expect(text).toMatch(/import \{[^}]*\buseHasCamera\b[^}]*\} from '@\/components\/CameraView';/);
    expect(text).toContain('useHasCamera()');
  });
});
