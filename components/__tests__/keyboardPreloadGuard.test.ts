import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const layout = readFileSync(join(__dirname, '../../app/app/_layout.tsx'), 'utf8');

describe('keyboard preload', () => {
  it('stays off, since it blocks the iOS main thread right after launch', () => {
    expect(layout.match(/<KeyboardProvider[^>]*>/g)).toEqual([
      '<KeyboardProvider preload={false}>',
    ]);
  });
});
