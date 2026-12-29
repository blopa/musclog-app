import { readFileSync } from 'fs';
import { join } from 'path';

import { TAB_ROUTES } from '@/components/navigation/tabRoutes';

const root = join(__dirname, '..', '..');
const source = (...segments: string[]) =>
  readFileSync(join(root, ...segments), 'utf8').replace(/\s+/g, ' ');

describe('the bottom bar takes its own room in the layout', () => {
  it('is not floated over the screen, whose bottom edge it would then cover', () => {
    expect(source('components', 'NavigationMenu.tsx')).toMatch(
      /return \( <NavBar [^<>]*onLayout=\{handleBarLayout\}[^<>]*>/
    );

    const barBox = source('node_modules', 'platework', 'src', 'components', 'NavBar.tsx');

    expect(barBox).toMatch(/<View [^<>]*onLayout=\{onLayout\}/);
    for (const file of [
      barBox,
      source('node_modules', 'platework', 'src', 'flat', 'FlatNavBarFrame.tsx'),
    ]) {
      expect(file).not.toMatch(/\babsolute\b/);
    }
  });

  it('needs no spacer that guesses its height, which grows with the safe area', () => {
    for (const file of [
      source('components', 'NavigationMenu.tsx'),
      source('node_modules', 'platework', 'src', 'components', 'NavBar.tsx'),
      source('node_modules', 'platework', 'src', 'flat', 'FlatNavBarFrame.tsx'),
      source('components', 'ScreenLayout.tsx'),
      source('app', 'app', '(tabs)', '_layout.tsx'),
    ]) {
      expect(file).not.toMatch(/height: theme\./);
    }
  });

  it('is drawn once by the tab navigator and kept mounted across barless tabs', () => {
    const tabsLayout = source('app', 'app', '(tabs)', '_layout.tsx');
    expect(tabsLayout).toContain('tabBar={renderTabBar}');
    expect(tabsLayout).toContain('<NavigationMenu');

    for (const { name } of TAB_ROUTES) {
      const tabSource = source('app', 'app', '(tabs)', `${name}.tsx`);
      expect([
        name,
        tabSource.includes('NavigationMenu') || tabSource.includes('bottomBar='),
      ]).toEqual([name, false]);
    }
  });
});
