import { readFileAsStringAsync } from '@/utils/file';
import { readMealPhotosAsBase64 } from '../mealPhotoFiles';

jest.mock('@/utils/file', () => ({ readFileAsStringAsync: jest.fn() }));

describe('readMealPhotosAsBase64', () => {
  const readFile = jest.mocked(readFileAsStringAsync);

  beforeEach(() => readFile.mockReset());

  it('deduplicates identical image contents from different paths, preserving order', async () => {
    readFile
      .mockResolvedValueOnce('same')
      .mockResolvedValueOnce('other')
      .mockResolvedValueOnce('same');

    await expect(readMealPhotosAsBase64(['a.jpg', 'b.jpg', 'copy.jpg'])).resolves.toEqual([
      'same',
      'other',
    ]);
  });

  it('returns a string for one unique image and an array for zero or multiple images', async () => {
    readFile.mockResolvedValueOnce('same').mockResolvedValueOnce('same');
    await expect(readMealPhotosAsBase64(['a.jpg', 'copy.jpg'])).resolves.toBe('same');
    await expect(readMealPhotosAsBase64([])).resolves.toEqual([]);
    readFile.mockResolvedValueOnce('one').mockResolvedValueOnce('two');
    await expect(readMealPhotosAsBase64(['a.jpg', 'b.jpg'])).resolves.toEqual(['one', 'two']);
  });

  it('propagates read failures', async () => {
    const error = new Error('read failed');
    readFile.mockRejectedValueOnce(error);
    await expect(readMealPhotosAsBase64(['a.jpg'])).rejects.toBe(error);
  });
});
