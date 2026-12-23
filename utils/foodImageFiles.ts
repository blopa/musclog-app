import { File } from 'expo-file-system';

export function replacedLocalFoodImage(
  previousImage: string | undefined,
  nextImage: string | undefined
): string | undefined {
  if (!previousImage || !previousImage.startsWith('file://') || previousImage === nextImage) {
    return undefined;
  }

  return previousImage;
}

export async function deleteFoodImage(imageUri: string): Promise<void> {
  try {
    if (!imageUri.startsWith('file://')) {
      return;
    }

    const file = new File(imageUri);
    if (file.exists) {
      file.delete();
    }
  } catch {}
}
