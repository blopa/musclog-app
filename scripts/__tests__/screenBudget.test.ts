import { readFileSync } from 'node:fs';
import path from 'node:path';

const { DOC_PATH, SCREEN_LIMIT, countScreens, renderDoc } = require('../screen-budget');

const ROOT = path.resolve(__dirname, '../..');

describe('screen budget', () => {
  const screens = countScreens(ROOT);

  it(`keeps the app at ${SCREEN_LIMIT} screens or fewer: merge or reuse one before adding more`, () => {
    expect(screens.total).toBeLessThanOrEqual(SCREEN_LIMIT);
  });

  it('keeps docs/SCREENS.md current: run `npm run screens`', () => {
    expect(readFileSync(path.join(ROOT, DOC_PATH), 'utf8')).toBe(renderDoc(screens));
  });

  it('has every raw Modal classified as a screen or not in scripts/screen-budget.js', () => {
    expect(screens.unclassifiedModalFiles).toEqual([]);
  });

  it('counts a modal again once something imports it: drop it from UNOPENED_MODALS', () => {
    expect(screens.openedUnopenedModals).toEqual([]);
  });
});
