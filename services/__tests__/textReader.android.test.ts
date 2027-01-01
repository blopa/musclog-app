import type { textReader as TextReader } from '../textReader.android';

jest.mock('rn-mlkit-ocr', () => ({ recognizeText: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  writeAsStringAsync: jest.fn(async () => undefined),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const STILL_DOWNLOADING = 'Waiting for the text optional module to be downloaded';

let textReader: typeof TextReader;
let recognize: jest.Mock;
let handleError: jest.Mock;

beforeEach(() => {
  jest.resetModules();
  ({ textReader } = require('../textReader.android'));
  recognize = (require('rn-mlkit-ocr') as { recognizeText: jest.Mock }).recognizeText;
  handleError = (require('@/utils/handleError') as { handleError: jest.Mock }).handleError;
  recognize.mockResolvedValue([]);
});

describe('textReader on Android', () => {
  it('is not ready before the first probe', () => {
    expect(textReader.getSnapshot()).toBe(false);
    expect(recognize).not.toHaveBeenCalled();
  });

  it('is ready once ML Kit answers the probe and tells listeners', async () => {
    const listener = jest.fn();
    textReader.subscribe(listener);

    await textReader.refresh();

    expect(textReader.getSnapshot()).toBe(true);
    expect(listener).toHaveBeenCalled();
    expect(handleError).not.toHaveBeenCalled();
  });

  it('is not ready while Play services is still downloading the recognizer', async () => {
    recognize.mockRejectedValueOnce(new Error(STILL_DOWNLOADING));

    await textReader.refresh();

    expect(textReader.getSnapshot()).toBe(false);
    expect(handleError).not.toHaveBeenCalled();
  });

  it('asks again on the next refresh after the recognizer was still downloading', async () => {
    recognize.mockRejectedValueOnce(new Error(STILL_DOWNLOADING));

    await textReader.refresh();
    await textReader.refresh();

    expect(recognize).toHaveBeenCalledTimes(2);
    expect(textReader.getSnapshot()).toBe(true);
  });

  it('does not probe again once ready', async () => {
    await textReader.refresh();
    await textReader.refresh();

    expect(recognize).toHaveBeenCalledTimes(1);
  });

  it('reports an unexpected failure once and stays not ready', async () => {
    recognize.mockRejectedValue(new Error('ml kit broke'));

    await textReader.refresh();
    await textReader.refresh();

    expect(textReader.getSnapshot()).toBe(false);
    expect(handleError).toHaveBeenCalledTimes(1);
  });
});
