import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');

function sourceFiles(directory: string): string[] {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : sourceFiles(path);
    }

    return path.endsWith('.tsx') ? [path] : [];
  });
}

const SHAPE_WITH_ON_LAYOUT =
  /<(Circle|Ellipse|G|Line|Path|Polygon|Polyline|Rect|SvgText|AnimatedG|AnimatedPath)\b[^>]*\bonLayout=/;

describe('react-native-svg layout events', () => {
  it('sends no event from Android when a shape moves', () => {
    expect(
      read('node_modules/react-native-svg/android/src/main/java/com/horcrux/svg/VirtualView.java')
    ).not.toContain('new SvgOnLayoutEvent(');
  });

  it('sends no event from iOS when a shape moves', () => {
    expect(read('node_modules/react-native-svg/apple/RNSVGNode.mm')).not.toMatch(
      /_eventEmitter\)\s*\.onSvgLayout\(/
    );
  });

  it('has no shape waiting for one', () => {
    const waiting = ['app', 'components', 'node_modules/platework/src']
      .flatMap(sourceFiles)
      .filter((file) => SHAPE_WITH_ON_LAYOUT.test(read(file)));

    expect(waiting).toEqual([]);
  });
});
