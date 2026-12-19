import { readFileAsStringAsync } from '@/utils/file';

export async function readMealPhotosAsBase64(
  photos: readonly string[]
): Promise<string | string[]> {
  const loadedImages = await Promise.all(
    photos.map((uri) =>
      readFileAsStringAsync(uri, { encoding: 'base64' } as { encoding: 'base64' })
    )
  );
  const images = [...new Set(loadedImages)];

  return images.length === 1 ? images[0] : images;
}
