import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { pressRippleProps } from 'platework/src/utils/pressRipple';

const ROOT = join(__dirname, '..', '..');

function source(relativePath: string): string {
  return readFileSync(join(ROOT, relativePath), 'utf8').replace(/\s+/g, ' ');
}

function sourceFiles(directory: string): string[] {
  return readdirSync(join(ROOT, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : sourceFiles(path);
    }

    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

const RIPPLED_CONTROLS = [
  'node_modules/platework/src/flat/FlatNavBarItem.tsx',
  'node_modules/platework/src/flat/FlatButton.tsx',
  'node_modules/platework/src/components/IconButton.tsx',
  'node_modules/platework/src/flat/FlatIconButton.tsx',
  'node_modules/platework/src/flat/FlatChip.tsx',
  'components/theme/IconPicker.tsx',
  'node_modules/platework/src/components/ListRow.tsx',
  'node_modules/platework/src/flat/FlatListRow.tsx',
  'node_modules/platework/src/flat/FlatSegmentedControl.tsx',
  'node_modules/platework/src/components/SettingsCard.tsx',
  'node_modules/platework/src/flat/FlatSettingsCard.tsx',
  'components/cards/NoteCard.tsx',
  'components/cards/NoteRow.tsx',
];

const CLIPPING_BY_CLASS = [
  'node_modules/platework/src/flat/FlatNavBarItem.tsx',
  'node_modules/platework/src/components/IconButton.tsx',
  'node_modules/platework/src/flat/FlatIconButton.tsx',
  'node_modules/platework/src/flat/FlatChip.tsx',
  'components/theme/IconPicker.tsx',
  'node_modules/platework/src/flat/FlatListRow.tsx',
  'node_modules/platework/src/flat/FlatSegmentedControl.tsx',
  'components/cards/NoteCard.tsx',
  'components/cards/NoteRow.tsx',
];

const MAY_NAME_THE_RIPPLE_PROP = [
  'node_modules/platework/src/utils/pressRipple.ts',
  'node_modules/platework/src/skin/SkinBox.tsx',
];

describe('Android press ripple', () => {
  it.each(RIPPLED_CONTROLS)('%s takes its ripple from usePressRipple', (file) => {
    expect(source(file)).toContain('usePressRipple(');
  });

  it.each(CLIPPING_BY_CLASS)('%s clips its ripple to its own shape', (file) => {
    expect(source(file)).toContain('overflow-hidden');
  });

  it('Button clips its ripple through its style', () => {
    expect(source('node_modules/platework/src/flat/FlatButton.tsx')).toContain(
      "overflow: 'hidden'"
    );
  });

  it('writes android_ripple only in the helper and in SkinPressable', () => {
    const offenders = [
      'components',
      'app',
      'hooks',
      'services',
      'utils',
      'node_modules/platework/src',
    ]
      .flatMap(sourceFiles)
      .filter((file) => source(file).includes('android_ripple'))
      .filter((file) => !MAY_NAME_THE_RIPPLE_PROP.includes(file));

    expect(offenders).toEqual([]);
  });

  it('draws the ripple in the foreground pass so overflow-hidden clips it to rounded corners', () => {
    const { android_ripple } = pressRippleProps({ os: 'android', color: '#000000' });

    expect(android_ripple).toMatchObject({ borderless: false, foreground: true });
  });

  it('keeps a ripple off plated skins, which move the key instead', () => {
    expect(source('node_modules/platework/src/skin/SkinBox.tsx')).toContain(
      'android_ripple={undefined} unstable_pressDelay={undefined}'
    );
  });
});
