import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

const CAMERA_ROOT =
  'node_modules/react-native-vision-camera/android/src/main/java/com/mrousavy/camera';
const UI_THREAD_SOURCE = `${CAMERA_ROOT}/core/utils/runOnUiThread.kt`;
const MODULE_SOURCE = `${CAMERA_ROOT}/react/CameraViewModule.kt`;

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

describe('react-native-vision-camera view-not-found patch', () => {
  it('hands a throw from the UI-thread lookup to the waiting coroutine', () => {
    const wait = functionBody(
      read(UI_THREAD_SOURCE),
      'suspend inline fun <T> runOnUiThreadAndWait'
    );

    expect(wait).toMatch(
      /try \{\s*continuation\.resume\(function\(\)\)\s*\} catch \(e: Throwable\) \{\s*continuation\.resumeWithException\(e\)\s*\}/
    );
  });

  it.each(['takePhoto', 'resumeRecording', 'stopRecording', 'cancelRecording', 'focus'])(
    'looks the view up for %s inside withPromise',
    (method) => {
      const body = functionBody(read(MODULE_SOURCE), `fun ${method}(`);

      expect(body.indexOf('withPromise(promise)')).toBeGreaterThan(-1);
      expect(body.indexOf('withPromise(promise)')).toBeLessThan(body.indexOf('findCameraView'));
    }
  );

  it('looks the view up for startRecording inside its try', () => {
    const body = functionBody(read(MODULE_SOURCE), 'fun startRecording(');

    expect(body.indexOf('try {')).toBeLessThan(body.indexOf('findCameraView'));
  });

  it('rejects the takeSnapshot promise when the view is gone', () => {
    const body = functionBody(read(MODULE_SOURCE), 'fun takeSnapshot(');

    expect(body).toMatch(
      /try \{\s*findCameraView\(viewTag\)\s*\} catch \(e: Throwable\) \{[\s\S]*promise\.reject\([\s\S]*return@launch/
    );
  });

  it('ships the patch for the installed version only', () => {
    const installed = JSON.parse(
      read('node_modules/react-native-vision-camera/package.json')
    ).version;

    expect(installed).toBe('4.7.3');
    expect(
      fs.existsSync(path.join(root, `patches/react-native-vision-camera+${installed}.patch`))
    ).toBe(true);
  });
});
