import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { DEBUG_SHORTCUTS, groupDebugShortcuts } from '@/constants/debugShortcuts';

const ROOT = join(__dirname, '../..');
const APP_DIR = join(ROOT, 'app', 'app');

const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');

function screenRoutes(dir: string, prefix: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      const isGroup = entry.name.startsWith('(') && entry.name.endsWith(')');
      return screenRoutes(join(dir, entry.name), isGroup ? prefix : `${prefix}/${entry.name}`);
    }

    if (!entry.name.endsWith('.tsx') || entry.name.endsWith('.web.tsx')) {
      return [];
    }

    const name = entry.name.replace(/\.tsx$/, '');
    if (name.startsWith('_')) {
      return [];
    }

    return [name === 'index' ? prefix || '/' : `${prefix}/${name}`];
  });
}

describe('debug shortcuts', () => {
  const routes = new Set(screenRoutes(APP_DIR, '/app'));

  it('only links to screens that exist', () => {
    const missing = DEBUG_SHORTCUTS.filter(
      ({ route }) => !routes.has(route.replace(/\/$/, '') || '/app')
    ).map(({ route }) => route);

    expect(missing).toEqual([]);
  });

  it('lists each route once', () => {
    const seen = DEBUG_SHORTCUTS.map(({ route }) => route);

    expect(new Set(seen).size).toBe(seen.length);
  });

  it('groups by category in first-seen order and drops nothing', () => {
    const groups = groupDebugShortcuts(DEBUG_SHORTCUTS);

    expect(groups.map(({ category }) => category)).toEqual([
      'Main',
      'Nutrition',
      'Workout',
      'Onboarding',
      'Test',
    ]);
    expect(groups.flatMap(({ shortcuts }) => shortcuts)).toEqual([...DEBUG_SHORTCUTS]);
  });

  it('keeps the quick links off the debug page and on their own screen', () => {
    const debugPage = read('app/app/test/debug.tsx');
    const shortcutsPage = read('app/app/test/debug-shortcuts.tsx');

    expect(debugPage).not.toContain('router.navigate');
    expect(debugPage).not.toContain('DEBUG_SHORTCUTS');
    expect(shortcutsPage).toContain('DEBUG_SHORTCUTS');
    expect(shortcutsPage).not.toContain('database');
  });

  it('offers both debug screens in the user menu outside production', () => {
    const menu = read('components/modals/UserMenuModal.tsx');
    const homeHeader = read('components/home/HomeHeader.tsx');

    expect(menu).toContain("t('userMenu.debugPage')");
    expect(menu).toContain("t('userMenu.debugShortcuts')");
    expect(homeHeader.replace(/\s+/g, ' ')).toContain(
      "{...(!isProduction() && { onDebugMenuPress: () => router.navigate('/app/test/debug'), onDebugShortcutsPress: () => router.navigate('/app/test/debug-shortcuts'), })}"
    );
  });
});
