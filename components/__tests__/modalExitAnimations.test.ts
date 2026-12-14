import { readFileSync } from 'fs';
import { join } from 'path';

const read = (file: string) => readFileSync(join(__dirname, '..', 'theme', file), 'utf8');

describe('a closing modal does not wait for exit animations inside it', () => {
  it.each(['Modal.tsx', 'Modal.ios.tsx'])('%s wraps everything it puts in the window', (file) => {
    const source = read(file).replace(/\s+/g, ' ');

    expect(source).toMatch(/<RNModal[^>]*> (\{\/\*.*?\*\/\} )?<SkipExitingOnClose>/);
    expect(source).toContain('</SkipExitingOnClose> </RNModal>');
  });

  it('skips them on the wrapper’s own unmount, on a view Fabric cannot flatten away', () => {
    const source = read('SkipExitingOnClose.tsx').replace(/\s+/g, ' ');

    expect(source).toMatch(/<LayoutAnimationConfig skipExiting> <View collapsable=\{false\}/);
  });
});
