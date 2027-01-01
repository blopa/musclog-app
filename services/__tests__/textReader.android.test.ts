import type { textReader as TextReader } from '../textReader.android';

jest.mock('rn-mlkit-ocr', () => ({ recognizeText: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  writeAsStringAsync: jest.fn(async () => undefined),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

let mockStoreState = 'notInstalled';
let mockStoreListener: () => void = () => undefined;

jest.mock('@/services/localModels/modelStore', () => ({
  localTextReaderStores: {
    large: {
      getSnapshot: () => ({ state: { kind: mockStoreState }, updateAvailable: false }),
      subscribe: (listener: () => void) => {
        mockStoreListener = listener;

        return () => undefined;
      },
      refresh: jest.fn(async () => undefined),
    },
    small: {
      getSnapshot: () => ({ state: { kind: 'notInstalled' }, updateAvailable: false }),
      subscribe: () => () => undefined,
      refresh: jest.fn(async () => undefined),
    },
  },
}));

const STILL_DOWNLOADING = 'Waiting for the text optional module to be downloaded';

let textReader: typeof TextReader;
let recognize: jest.Mock;
let handleError: jest.Mock;

beforeEach(() => {
  jest.resetModules();
  mockStoreState = 'notInstalled';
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

  it('can read with the downloaded reader before ML Kit has answered', () => {
    mockStoreState = 'ready';

    expect(textReader.getSnapshot()).toBe(true);
    expect(textReader.hasDownloadedReader()).toBe(true);
  });

  it('does not count ML Kit as the downloaded reader', async () => {
    await textReader.refresh();

    expect(textReader.hasDownloadedReader()).toBe(false);
  });

  it('tells listeners when the downloaded reader changes', () => {
    const listener = jest.fn();
    textReader.subscribe(listener);

    mockStoreListener();

    expect(listener).toHaveBeenCalledTimes(1);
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
