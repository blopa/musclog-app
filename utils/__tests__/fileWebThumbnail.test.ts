/** @jest-environment jsdom */
import { createThumbnail } from '../file.web';

jest.mock('@ericblade/quagga2', () => ({}));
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

it('requests JPEG and returns its base64 bytes for optical sharing', async () => {
  const encode = jest
    .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
    .mockReturnValue('data:image/jpeg;base64,/9j/');
  await expect(createThumbnail('blob:exercise')).resolves.toMatchObject({ base64: '/9j/' });
  expect(encode).toHaveBeenCalledWith('image/jpeg', 0.8);
});

it('does not pass through a PNG if JPEG encoding is unavailable', async () => {
  jest
    .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
    .mockReturnValue('data:image/png;base64,AAAA');
  await expect(createThumbnail('blob:exercise')).rejects.toThrow(
    'Unable to encode thumbnail as JPEG'
  );
});
