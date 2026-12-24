/** @jest-environment jsdom */
import {
  createThumbnail,
  saveBase64ExerciseImage,
  saveBase64ImageToFile,
  saveBase64MealImage,
} from '../file.web';

jest.mock('../barcodeScanner.web', () => ({ detectBarcodes: jest.fn() }));
jest.mock('@/database/exportDb', () => ({}));
jest.mock('@/database/importDb', () => ({}));
jest.mock('@/database/preMigrationBackup', () => ({}));

beforeEach(() => {
  jest.spyOn(globalThis, 'Image').mockImplementation(() => {
    const image = document.createElement('img');
    image.width = 20;
    image.height = 10;
    queueMicrotask(() => image.dispatchEvent(new Event('load')));
    return image;
  });
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: jest.fn(),
  } as unknown as CanvasRenderingContext2D);
});

afterEach(() => jest.restoreAllMocks());

it('requests JPEG and returns its base64 bytes without decoding the output a second time', async () => {
  const encode = jest
    .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
    .mockReturnValue('data:image/jpeg;base64,/9j/');
  await expect(createThumbnail('blob:exercise')).resolves.toEqual({
    uri: 'blob:exercise',
    base64: '/9j/',
    width: 300,
    height: 150,
  });
  expect(encode).toHaveBeenCalledWith('image/jpeg', 0.8);
  expect(globalThis.Image).toHaveBeenCalledTimes(1);
});

it('does not pass through a PNG if JPEG encoding is unavailable', async () => {
  jest
    .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
    .mockReturnValue('data:image/png;base64,AAAA');
  await expect(createThumbnail('blob:exercise')).rejects.toThrow(
    'Unable to encode thumbnail as JPEG'
  );
});

it('returns consistent JPEG data URIs from all web base64 image savers', async () => {
  await expect(saveBase64ImageToFile('abc')).resolves.toBe('data:image/jpeg;base64,abc');
  await expect(saveBase64ExerciseImage('abc')).resolves.toBe('data:image/jpeg;base64,abc');
  await expect(saveBase64MealImage('abc')).resolves.toBe('data:image/jpeg;base64,abc');
  await expect(saveBase64MealImage('data:image/jpeg;base64,xyz')).resolves.toBe(
    'data:image/jpeg;base64,xyz'
  );
});
