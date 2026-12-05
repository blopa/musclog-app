import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

const PAGER_SOURCE =
  'node_modules/react-native-pager-view/android/src/main/java/com/reactnativepagerview/ComposePagerView.kt';

function functionBody(source: string, signature: string): string {
  const start = source.indexOf(signature);

  expect(start).toBeGreaterThan(-1);

  const open = source.indexOf('{', start);
  let depth = 0;

  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') {
      depth += 1;
    } else if (source[index] === '}') {
      depth -= 1;

      if (depth === 0) {
        return source.slice(open, index + 1);
      }
    }
  }

  throw new Error(`No closing brace for ${signature}`);
}

describe('react-native-pager-view attach-time measure patch', () => {
  it('measures the ComposeView after attach only while it still has a composition', () => {
    const attach = functionBody(read(PAGER_SOURCE), 'override fun onAttachedToWindow()');
    const posted = functionBody(attach, 'post');

    expect(posted).toMatch(
      /if \(composeView\?\.hasComposition == true\) \{\s*measureAndLayoutComposeView\(\)\s*\}/
    );
    expect(
      posted.replace(/if \(composeView\?\.hasComposition == true\) \{[^}]*\}/, '')
    ).not.toContain('measureAndLayoutComposeView()');
  });

  it('ships the patch for the installed version only', () => {
    const installed = JSON.parse(read('node_modules/react-native-pager-view/package.json')).version;
    const patchFile = `patches/react-native-pager-view+${installed}.patch`;

    expect(installed).toBe('9.0.7');
    expect(fs.existsSync(path.join(root, patchFile))).toBe(true);
    expect(read(patchFile)).toContain('composeView?.hasComposition == true');
  });
});
