import { action } from 'storybook/actions';

export async function pickImageFromGallery(): Promise<string | null> {
  action('Pick gallery image (preview cancellation)')();
  return null;
}

export async function pickImagesFromGallery(limit: number): Promise<string[]> {
  action('Pick gallery images (preview cancellation)')(limit);
  return [];
}

export async function pickAndCropImageFromGallery(): Promise<string | null> {
  return pickImageFromGallery();
}
