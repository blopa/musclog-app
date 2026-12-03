import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

// The library's TurboModule spec declares only `ocr`, but JS calls `create` and `detect`. Exposed
// through getTurboModule, `create` is undefined on iOS ("undefined is not a function"), so the
// iOS module stays a plain bridge module that React Native's legacy module interop serves.
describe('@gutenye/ocr-react-native iOS interop patch', () => {
  const mm = read('node_modules/@gutenye/ocr-react-native/ios/RNOcr.mm');
  const header = read('node_modules/@gutenye/ocr-react-native/ios/RNOcr.h');

  it('does not expose the module as a spec-limited TurboModule', () => {
    expect(mm).not.toContain('getTurboModule');
    expect(mm).not.toContain('NativeOcrSpecJSI');
    expect(header).not.toContain('NativeOcrSpec');
    expect(header).toContain('<RCTBridgeModule>');
  });

  it('still exports create and detect to JS', () => {
    expect(mm).toMatch(/RCT_EXPORT_METHOD\(create/);
    expect(mm).toMatch(/RCT_EXPORT_METHOD\(detect/);
  });

  it('builds the CTC row bounds without indexing one past the end', () => {
    const cpp = read('node_modules/@gutenye/ocr-react-native/cpp/recognition_process.cpp');

    expect(cpp).toContain('predict_batch.data() + n * predict_shape[2]');
    expect(cpp).not.toContain('&predict_batch[(n + 1)');
  });

  it('ships the patch for the pinned version', () => {
    const installed = JSON.parse(
      read('node_modules/@gutenye/ocr-react-native/package.json')
    ).version;

    expect(installed).toBe('1.4.9');
    const patch = read(`patches/@gutenye+ocr-react-native+${installed}.patch`);

    expect(patch).toContain('ios/RNOcr.mm');
    expect(patch).toContain('cpp/recognition_process.cpp');
  });
});
