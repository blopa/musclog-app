import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../..');
const PACKAGE = 'node_modules/@bsky.app/expo-image-crop-tool';
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

const source = read(`${PACKAGE}/ios/Cropper.swift`);

function delegateBody(name: string): string {
  const start = source.indexOf(`func ${name}(`);

  expect(start).toBeGreaterThan(-1);

  const end = source.indexOf('\n  }\n', start);

  return source.slice(start, end);
}

describe('expo-image-crop-tool dismissal patch', () => {
  it.each([
    ['cropViewControllerDidCrop', 'onCrop(res)'],
    ['cropViewControllerDidCancel', 'onError(CropperError.cancelled)'],
  ])('settles %s only once the crop screen has closed', (delegate, settle) => {
    const body = delegateBody(delegate);
    const closed = body.indexOf('cropViewController.dismiss(animated: true) {');

    expect(closed).toBeGreaterThan(-1);
    expect(body.indexOf(settle)).toBeGreaterThan(closed);
    expect(body.split(settle)).toHaveLength(2);
  });

  it('ships the patch for the installed version only', () => {
    const installed = JSON.parse(read(`${PACKAGE}/package.json`)).version;

    expect(installed).toBe('0.5.2');
    expect(
      fs.existsSync(path.join(root, `patches/@bsky.app+expo-image-crop-tool+${installed}.patch`))
    ).toBe(true);
  });
});
